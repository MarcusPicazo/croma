import type { FluidTuning } from '../config/fluid-tuning';
import { FluidEngine } from '../engine/fluid/FluidEngine';
import type { VoiceSignature } from './analyse';
import { PortraitScore } from './compose';
import { FORMATS, drawSignature, type PortraitFormatId, type SignatureText } from './signature';

/**
 * Renders a name portrait offscreen with the same liquid-light engine as the
 * home (FluidEngine in manual mode: fixed size, fixed 60 Hz steps), so the
 * same voice always gives the same image. Work is spread over animation
 * frames (a few simulation steps each) — the page never freezes. The final
 * composite runs once, at full resolution (2160×2700 or 1080×1920).
 */

const DT = 1 / 60;

/** Portrait look: the light lingers (it is a still), richer saturation, fine rings. */
export function portraitTuning(sig: VoiceSignature): Partial<FluidTuning> {
  return {
    simScale: 0.34,
    dyeScale: 2.4,
    pressureIterations: 28,
    velocityDissipation: 2,
    dyeDissipation: 0.16,
    curl: 14,
    exposure: 0.8 + 0.25 * sig.brightness,
    saturation: 0.88,
    bloomThreshold: 0.28,
    bloomIntensity: 0.6,
    grain: 0.022,
    vignette: 0.55,
    ringSpeed: 150,
    ringWidth: 2.6,
    ringLife: 3,
  };
}

function makeEngine(sig: VoiceSignature, format: PortraitFormatId, preserve: boolean): { canvas: HTMLCanvasElement; engine: FluidEngine } {
  const { width, height } = FORMATS[format];
  const canvas = document.createElement('canvas');
  const engine = new FluidEngine(canvas, {
    size: { width: width / 2, height: height / 2, pixelRatio: 2 },
    preserveDrawingBuffer: preserve,
    tuning: portraitTuning(sig),
  });
  return { canvas, engine };
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** The light alone (no text), as a 2D canvas of the format's size. */
export async function renderLight(sig: VoiceSignature, format: PortraitFormatId, onProgress?: (p: number) => void): Promise<HTMLCanvasElement> {
  const f = FORMATS[format];
  const { canvas, engine } = makeEngine(sig, format, true);
  try {
    await engine.ready;
    const score = new PortraitScore(sig, engine, { top: f.top, bottom: f.bottom });
    const steps = Math.round(score.duration / DT);
    const PER_FRAME = 8;
    for (let i = 0; i < steps; i++) {
      score.step(i * DT, DT);
      engine.advance(DT, false);
      if (i % PER_FRAME === PER_FRAME - 1) {
        onProgress?.(i / steps);
        await nextFrame();
      }
    }
    score.freezeRings();
    engine.present();
    const out = document.createElement('canvas');
    out.width = f.width;
    out.height = f.height;
    out.getContext('2d')!.drawImage(canvas, 0, 0, f.width, f.height);
    onProgress?.(1);
    return out;
  } finally {
    engine.destroy();
  }
}

/** Light + signature → a new canvas (the light is reused when the name changes). */
export function sign(light: HTMLCanvasElement, format: PortraitFormatId, text: SignatureText): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = light.width;
  out.height = light.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(light, 0, 0);
  drawSignature(ctx, format, text);
  return out;
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}

/* ─────────────────────────── 6-second story video ─────────────────────────── */

export function videoSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && !!pickMime();
}

function pickMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  // H.264/AAC in MP4 when the browser has it (Safari, Chrome) — what Instagram expects;
  // otherwise WebM. Never a bare "video/mp4": some engines put VP9 inside it.
  for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return null;
}

/**
 * The portrait forming, in real time, with the voice: 6 s, 1080×1920 (stories).
 * Canvas + audio → MediaRecorder. Runs in real time (≈ 6 s); nothing is uploaded.
 */
export async function recordVideo(
  sig: VoiceSignature,
  voice: AudioBuffer | null,
  ctx: AudioContext,
  text: SignatureText,
  chord: (dest: AudioNode, at: number) => void,
): Promise<{ blob: Blob; type: string }> {
  const mime = pickMime();
  if (!mime) throw new Error('MediaRecorder unsupported');
  const f = FORMATS.story;
  const { canvas, engine } = makeEngine(sig, 'story', false);
  await engine.ready;
  const out = document.createElement('canvas');
  out.width = f.width;
  out.height = f.height;
  const c2 = out.getContext('2d')!;
  c2.fillStyle = '#000';
  c2.fillRect(0, 0, f.width, f.height);

  const dest = ctx.createMediaStreamDestination();
  const stream = new MediaStream([...out.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));

  const score = new PortraitScore(sig, engine, { top: f.top, bottom: f.bottom });
  const TOTAL = 6;
  rec.start(250);
  const t0 = ctx.currentTime + 0.1;
  if (voice) {
    const src = new AudioBufferSourceNode(ctx, { buffer: voice });
    src.connect(dest);
    src.start(t0);
  }
  chord(dest, t0 + score.duration - 1.4);
  const start = performance.now();
  let last = start;
  let simT = 0;
  let frames = 0;
  await new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const elapsed = (now - start) / 1000;
      const dt = Math.min(1 / 20, (now - last) / 1000);
      last = now;
      // 60 Hz steps, caught up to real time — but never more than 3 per frame
      // (a slow device gets a slower formation, not a frozen one).
      for (let n = 0; n < 3 && simT < elapsed - 0.05 && simT < TOTAL; n++) {
        score.step(simT, DT);
        engine.advance(DT, false);
        simT += DT;
      }
      frames++;
      if (dt > 0) engine.present();
      c2.drawImage(canvas, 0, 0, f.width, f.height);
      const sigIn = Math.min(1, Math.max(0, (elapsed - (score.duration - 0.6)) / 0.8));
      if (sigIn > 0) drawSignature(c2, 'story', text, sigIn);
      if (elapsed < TOTAL) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  await done;
  engine.destroy();
  if (import.meta.env.DEV) console.info(`[Croma] video: ${frames} frames`);
  const type = mime.split(';')[0]!;
  return { blob: new Blob(chunks, { type }), type };
}
