import type { Mixer } from '../audio/mixer';
import type { VoiceSignature } from '../name/analyse';
import type { NameRecorder } from '../name/recorder';
import type { PortraitFormatId, SignatureText } from '../name/signature';
import type { NameActDict } from '../i18n/types';
import { getSynth, isSoundOn } from '../lib/sound-store';
import { announceNote } from './note-bus';
import type { World } from './world';

/**
 * Act IV — "Say your name." Hold to speak (≤ 4 s) or type the name; the voice
 * is analysed on the device and painted as a portrait (4:5 post, 9:16 story)
 * that reveals itself while the voice plays back. Heavy modules (analysis,
 * renderer) load only when the act is near.
 */

interface Deps {
  world: World;
  mixer: () => Mixer | null;
  /** Creates/resumes audio inside a user gesture. */
  ensureAudio: () => void;
  reduced: boolean;
}

interface Data {
  dict: NameActDict;
  notes: string[];
  credit: string;
  locale: 'en' | 'es';
}

type NameModules = {
  analyse: typeof import('../name/analyse');
  text: typeof import('../name/from-text');
  portrait: typeof import('../name/portrait');
  signature: typeof import('../name/signature');
  describe: typeof import('../name/describe');
  recorder: typeof import('../name/recorder');
  compose: typeof import('../name/compose');
};

let modules: Promise<NameModules> | null = null;
function load(): Promise<NameModules> {
  modules ??= Promise.all([
    import('../name/analyse'),
    import('../name/from-text'),
    import('../name/portrait'),
    import('../name/signature'),
    import('../name/describe'),
    import('../name/recorder'),
    import('../name/compose'),
  ]).then(([analyse, text, portrait, signature, describe, recorder, compose]) => ({ analyse, text, portrait, signature, describe, recorder, compose }));
  return modules;
}

const MAX_SECONDS = 4;
const TAP_MS = 280;

export function initNameAct(root: HTMLElement, deps: Deps): void {
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  let data: Data;
  try {
    data = JSON.parse($('[data-name-i18n]').textContent ?? '{}') as Data;
  } catch {
    return;
  }
  const d = data.dict;
  const hold = $<HTMLButtonElement>('[data-name-hold]');
  const holdLabel = $('[data-name-hold-label]');
  const form = $<HTMLFormElement>('[data-name-form]');
  const nameInput = $<HTMLInputElement>('#act4-name');
  const mode = $<HTMLButtonElement>('[data-name-mode]');
  const hint = $('#act4-hint');
  const status = $('[data-name-status]');
  const progress = $('[data-name-progress]');
  const result = $('[data-name-result]');
  const frame = $('[data-name-frame]');
  const img = $<HTMLImageElement>('[data-name-img]');
  const desc = $('[data-name-desc]');
  const title = $('[data-name-result-title]');
  const sign = $<HTMLInputElement>('[data-name-sign]');
  const btnDownload = $<HTMLButtonElement>('[data-name-download]');
  const btnShare = $<HTMLButtonElement>('[data-name-share]');
  const btnVideo = $<HTMLButtonElement>('[data-name-video]');
  const btnReplay = $<HTMLButtonElement>('[data-name-replay]');
  const btnAgain = $<HTMLButtonElement>('[data-name-again]');

  // Prefetch the code when the act approaches.
  new IntersectionObserver(
    (entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) {
        void load();
        obs.disconnect();
      }
    },
    { rootMargin: '800px 0px' },
  ).observe(root);

  const setState = (s: string) => (root.dataset.state = s);
  const say = (msg: string) => {
    status.textContent = msg;
  };
  const setProgress = (p: number | null) => {
    progress.hidden = p === null;
    if (p !== null) progress.style.setProperty('--p', p.toFixed(3));
  };

  // ───────────── state of the current portrait ─────────────
  let sig: VoiceSignature | null = null;
  let voice: AudioBuffer | null = null;
  let typed = false;
  let format: PortraitFormatId = 'post';
  const lights: Partial<Record<PortraitFormatId, HTMLCanvasElement>> = {};
  let blob: Blob | null = null;
  let url = '';
  let busy = false;

  const signatureText = async (): Promise<SignatureText> => {
    const m = await load();
    const s = sig!;
    const name = sign.value.trim().slice(0, 32) || d.yourVoice;
    const date = new Intl.DateTimeFormat(data.locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    return {
      name,
      note: `${m.describe.noteLabel(s.dominant, data.notes)} · ${Math.round(m.describe.noteHz(s.dominant))} Hz`,
      accent: m.describe.noteColorHex(s.dominant),
      date,
      credit: data.credit,
    };
  };

  /** (Re)signs the current format and shows it. */
  const present = async () => {
    const m = await load();
    const light = lights[format];
    if (!light || !sig) return;
    const signed = m.portrait.sign(light, format, await signatureText());
    blob = await m.portrait.toPng(signed);
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    img.src = url;
    frame.dataset.format = format;
    img.width = format === 'post' ? 1080 : 1080;
    img.height = format === 'post' ? 1350 : 1920;
  };

  const ensureLight = async (f: PortraitFormatId) => {
    if (lights[f] || !sig) return;
    const m = await load();
    say(d.painting);
    setProgress(0);
    lights[f] = await m.portrait.renderLight(sig, f, (p) => setProgress(p));
    setProgress(null);
  };

  // ───────────── sound: playback, chord, light echo ─────────────
  const chordInto = (ctx: BaseAudioContext, dest: AudioNode, at: number) => {
    if (!sig) return;
    const root0 = sig.dominant;
    [root0 - 12, root0, root0 + 7, root0 + 12].forEach((m, i) => {
      const f = 440 * Math.pow(2, (m - 69) / 12);
      const o = new OscillatorNode(ctx, { type: 'sine', frequency: f });
      const g = new GainNode(ctx, { gain: 0 });
      const peak = [0.1, 0.14, 0.08, 0.06][i]!;
      g.gain.setValueAtTime(0, at + i * 0.04);
      g.gain.linearRampToValueAtTime(peak, at + i * 0.04 + 0.02);
      g.gain.setTargetAtTime(0, at + 0.3, 0.9);
      o.connect(g).connect(dest);
      o.start(at + i * 0.04);
      o.stop(at + 5);
    });
  };

  let echo: { score: import('../name/compose').PortraitScore; t: number; until: number } | null = null;
  deps.world.onFrame((dt) => {
    if (!echo) return;
    echo.t += dt;
    echo.score.step(echo.t, dt);
    if (echo.t > echo.until) echo = null;
  });

  const perform = async () => {
    if (!sig) return;
    const m = await load();
    const span = m.compose.voiceSpan(sig);
    frame.style.setProperty('--reveal', `${(span + 1).toFixed(2)}s`);
    frame.classList.remove('is-revealing');
    void frame.offsetWidth; // restart the animation
    frame.classList.add('is-revealing');
    const mixer = deps.mixer();
    if (mixer && voice) {
      const ctx = mixer.ctx;
      const t0 = ctx.currentTime + 0.05;
      const src = new AudioBufferSourceNode(ctx, { buffer: voice });
      src.connect(mixer.narration);
      src.start(t0);
      chordInto(ctx, mixer.ui, t0 + span + 0.15);
    } else if (isSoundOn()) {
      getSynth()?.play(440 * Math.pow(2, (sig.dominant - 69) / 12), { velocity: 0.6, hold: 1.2, force: true });
    }
    announceNote(sig.dominant);
    // The voice also passes through the page's light, softly.
    const engine = deps.world.engine;
    if (engine && !deps.reduced) {
      echo = { score: new m.compose.PortraitScore(sig, engine, { top: 0.3, bottom: 0.75, gain: 0.45 }), t: 0, until: span + 0.5 };
    }
  };

  // ───────────── generate ─────────────
  const generate = async (s: VoiceSignature, v: AudioBuffer | null, isTyped: boolean, name: string) => {
    const m = await load();
    sig = s;
    voice = v;
    typed = isTyped;
    delete lights.post;
    delete lights.story;
    format = 'post';
    root.querySelector<HTMLInputElement>('input[name="act4-format"][value="post"]')!.checked = true;
    sign.value = name;
    root.style.setProperty('--voice', m.describe.noteColorHex(s.dominant));
    setState('working');
    await m.signature.ensureFonts();
    await ensureLight('post');
    await present();
    const text = m.describe.describe(s, data.locale, data.notes, typed);
    desc.textContent = text;
    img.alt = text;
    result.hidden = false;
    setState('result');
    say(`${d.ready} ${text}`);
    title.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'center', behavior: deps.reduced ? 'auto' : 'smooth' });
    btnVideo.hidden = !m.portrait.videoSupported();
    void perform();
  };

  // ───────────── recording ─────────────
  let rec: NameRecorder | null = null;
  let recording = false;
  let pressAt = 0;
  let toggleMode = false;
  let startedAt = 0;
  let stopTimer = 0;
  let liveOff: (() => void) | null = null;

  const live = (r: NameRecorder) => {
    const w = deps.world;
    let lastMidi = 57;
    let lastDb = -100;
    liveOff = w.onFrame(() => {
      const v = r.read();
      const elapsed = (performance.now() - startedAt) / 1000;
      hold.style.setProperty('--rec', Math.min(1, elapsed / MAX_SECONDS).toFixed(3));
      if (v.db < -52) {
        lastDb = v.db;
        return;
      }
      if (v.midi > 0) lastMidi = v.midi;
      const x = w.width * (0.15 + 0.7 * Math.min(1, elapsed / MAX_SECONDS));
      const y = w.height * (0.72 - 0.4 * Math.min(1, Math.max(0, (lastMidi - 45) / 30)));
      const level = Math.min(1, (v.db + 52) / 36);
      const radius = (14 + 30 * v.f1) * w.scale;
      w.note(lastMidi, x, y, 0.05 + 0.12 * level, radius, 140 * w.scale, -60 * (v.f2 - v.f1) * w.scale, Math.min(0.6, v.f2 * 0.8));
      if (v.db - lastDb > 9) w.ring(lastMidi, x, y, 0.35, 0.8);
      lastDb = v.db;
      root.style.setProperty('--voice', noteHexCache(lastMidi));
    });
  };
  const hexes = new Map<number, string>();
  const noteHexCache = (midi: number) => {
    const k = Math.round(midi);
    if (!hexes.has(k)) void load().then((m) => hexes.set(k, m.describe.noteColorHex(k)));
    return hexes.get(k) ?? '#fff';
  };

  const showTyping = (on: boolean) => {
    form.hidden = !on;
    hold.hidden = on;
    hint.hidden = on;
    mode.textContent = on ? (mode.dataset.voice ?? '') : (mode.dataset.type ?? '');
    if (on) nameInput.focus();
  };

  const beginRecording = async () => {
    if (busy || recording) return;
    deps.ensureAudio();
    const mixer = deps.mixer();
    if (!mixer) return showTyping(true);
    const m = await load();
    if (!m.recorder.micSupported()) {
      say(d.micErrors.unsupported);
      return showTyping(true);
    }
    rec ??= new m.recorder.NameRecorder(mixer.ctx);
    if (!rec.isOpen) {
      say(d.requesting);
      try {
        await rec.open();
      } catch (e) {
        say(d.micErrors[(e as keyof NameActDict['micErrors']) in d.micErrors ? (e as keyof NameActDict['micErrors']) : 'unknown']);
        return showTyping(true);
      }
      // Released while the permission prompt was up: start in tap (toggle) mode.
      if (!pressing) toggleMode = true;
    }
    recording = true;
    startedAt = performance.now();
    rec.start();
    hold.setAttribute('aria-pressed', 'true');
    holdLabel.textContent = (toggleMode ? holdLabel.dataset.stop : holdLabel.dataset.release) ?? '';
    setState('recording');
    say(d.listening);
    live(rec);
    stopTimer = window.setTimeout(() => void endRecording(), MAX_SECONDS * 1000);
  };

  const endRecording = async () => {
    if (!recording || !rec) return;
    recording = false;
    toggleMode = false;
    clearTimeout(stopTimer);
    liveOff?.();
    liveOff = null;
    hold.setAttribute('aria-pressed', 'false');
    hold.style.setProperty('--rec', '0');
    holdLabel.textContent = holdLabel.dataset.hold ?? '';
    busy = true;
    setState('working');
    say(d.analysing);
    try {
      const buffer = await rec.stop();
      const m = await load();
      const s = buffer ? await m.analyse.analyseVoice(buffer.getChannelData(0), buffer.sampleRate, { yieldEvery: 24 }) : null;
      if (!s) {
        setState('idle');
        say(d.noVoice);
        return;
      }
      await generate(s, buffer, false, '');
    } finally {
      busy = false;
    }
  };

  let pressing = false;
  const press = () => {
    pressing = true;
    pressAt = performance.now();
    if (recording && toggleMode) {
      void endRecording();
      return;
    }
    void beginRecording();
  };
  const release = () => {
    pressing = false;
    if (!recording) return;
    if (performance.now() - pressAt < TAP_MS) {
      toggleMode = true; // a tap: keep listening until the next tap (or 4 s)
      holdLabel.textContent = holdLabel.dataset.stop ?? '';
    }
    if (!toggleMode) void endRecording();
  };
  hold.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    hold.setPointerCapture?.(e.pointerId);
    press();
  });
  hold.addEventListener('pointerup', release);
  hold.addEventListener('pointercancel', release);
  hold.addEventListener('contextmenu', (e) => e.preventDefault());
  hold.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      press();
    }
  });
  hold.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      release();
    }
  });
  // Clicks are handled by press/release (keyboard "click" would double-fire).
  hold.addEventListener('click', (e) => e.preventDefault());

  mode.addEventListener('click', () => showTyping(form.hidden));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim().slice(0, 32);
    if (!name || busy) return;
    busy = true;
    deps.ensureAudio();
    setState('working');
    say(d.painting);
    try {
      const m = await load();
      const buffer = await m.text.synthesizeName(m.text.nameToPhrase(name));
      const s = await m.analyse.analyseVoice(buffer.getChannelData(0), buffer.sampleRate, { yieldEvery: 24 });
      if (!s) throw new Error('no signature');
      await generate(s, buffer, true, name);
    } catch (err) {
      console.warn('[Croma] portrait failed', err);
      setState('idle');
      say(d.micErrors.unknown);
    } finally {
      busy = false;
    }
  });

  // ───────────── result actions ─────────────
  let signTimer = 0;
  sign.addEventListener('input', () => {
    clearTimeout(signTimer);
    signTimer = window.setTimeout(() => void present(), 250);
  });
  root.querySelectorAll<HTMLInputElement>('input[name="act4-format"]').forEach((r) =>
    r.addEventListener('change', async () => {
      if (!r.checked) return;
      format = r.value as PortraitFormatId;
      const all = [btnDownload, btnShare, btnVideo];
      all.forEach((b) => (b.disabled = true));
      await ensureLight(format);
      await present();
      all.forEach((b) => (b.disabled = false));
      say(d.ready);
    }),
  );

  const fileName = (ext: string) => {
    const slug = (sign.value || d.yourVoice)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `croma-${slug || 'voice'}-${format}.${ext}`;
  };
  const download = (b: Blob, name: string) => {
    const a = document.createElement('a');
    const u = URL.createObjectURL(b);
    a.href = u;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  };

  btnDownload.addEventListener('click', () => blob && download(blob, fileName('png')));
  btnShare.addEventListener('click', async () => {
    if (!blob) return;
    const file = new File([blob], fileName('png'), { type: 'image/png' });
    const payload: ShareData = { files: [file], title: d.shareText, text: `${desc.textContent ?? ''}` };
    if (navigator.canShare?.(payload)) {
      try {
        await navigator.share(payload);
      } catch (e) {
        if ((e as { name?: string }).name !== 'AbortError') download(blob, file.name);
      }
    } else download(blob, file.name);
  });
  btnVideo.addEventListener('click', async () => {
    const mixer = deps.mixer();
    if (!sig || !mixer || busy) return;
    busy = true;
    btnVideo.disabled = true;
    say(d.videoWorking);
    try {
      const m = await load();
      const { blob: video, type } = await m.portrait.recordVideo(sig, voice, mixer.ctx, await signatureText(), (dest, at) => chordInto(mixer.ctx, dest, at));
      download(video, fileName(type.includes('mp4') ? 'mp4' : 'webm').replace(`-${format}.`, '-story.'));
      say(d.ready);
    } catch (err) {
      console.warn('[Croma] video failed', err);
      btnVideo.hidden = true;
    } finally {
      busy = false;
      btnVideo.disabled = false;
    }
  });
  btnReplay.addEventListener('click', () => {
    deps.ensureAudio();
    void perform();
  });
  btnAgain.addEventListener('click', () => {
    result.hidden = true;
    sig = null;
    voice = null;
    blob = null;
    if (url) URL.revokeObjectURL(url);
    url = '';
    img.removeAttribute('src');
    setState('idle');
    say('');
    (form.hidden ? hold : nameInput).focus();
  });
}
