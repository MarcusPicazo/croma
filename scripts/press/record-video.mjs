/**
 * Submission / social video (≈65 s, 1920×1080, 30 fps, H.264 + AAC):
 * gate → act I (liquid light) → acts II–III → act IV (a name portrait) → rooms → platform (playing) → Synesthetic Spaces → credits.
 *
 *   npm run build && npm run preview          # terminal 1
 *   npm run press:video                       # terminal 2 (BASE=http://localhost:4321)
 *   FPS=60 npm run press:video                # smoother, 2× the frames
 *
 * How: the page runs on a virtual clock (capture-kit.mjs) and is captured
 * frame by frame, so the result is perfectly smooth on any machine (even
 * CPU-only). Playwright can't record audio, so every note the synth plays is
 * logged with its exact time and the soundtrack is re-synthesized offline with
 * the same timbre (FM bell + reverb), sample-aligned to the picture.
 *
 * Output: press-output/croma-<date>-1080p.mp4 (gitignored; upload it to Vimeo/YouTube).
 * Needs ffmpeg on PATH.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { LAUNCH_ARGS, blur, installVirtualClock, open, stepUntil } from './capture-kit.mjs';

const BASE = process.env.BASE ?? 'http://localhost:4321';
const FPS = Number(process.env.FPS ?? 30);
const OUT_DIR = fileURLToPath(new URL('../../press-output/', import.meta.url));
const FRAMES = `${OUT_DIR}frames/`;
const DT = 1000 / FPS;

rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

const browser = await chromium.launch({ args: LAUNCH_ARGS });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await installVirtualClock(page);
await page.addInitScript(() => {
  window.__cromaNoteLog = [];
});

let frame = 0;
const notes = []; // { time (s in video), f, v }

/** Advances one frame of virtual time, captures it, collects synth notes. */
async function tick() {
  await page.clock.runFor(DT);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  writeFileSync(`${FRAMES}${String(frame).padStart(6, '0')}.jpg`, buf);
  const { log, now } = await page.evaluate(() => {
    const l = window.__cromaNoteLog.splice(0);
    return { log: l, now: performance.now() };
  });
  const tVideo = frame / FPS;
  for (const n of log) notes.push({ time: Math.max(0, tVideo - (now - n.t) / 1000), f: n.f, v: n.v });
  frame++;
  if (frame % FPS === 0) process.stdout.write(`\r${(frame / FPS).toFixed(0)} s captured…`);
}
const hold = async (seconds) => {
  for (let i = 0; i < Math.round(seconds * FPS); i++) await tick();
};

// ─── 1. The gate and act I: the cursor stirs the liquid light (≈14 s) ───────
await open(page, `${BASE}/`);
await page.mouse.move(960, 700);
for (let i = 0; i < 400; i++) {
  // Light and sound load behind the gate (the provisional piece renders in real time).
  await page.clock.runFor(50);
  await page.waitForTimeout(30);
  if ((await page.$eval('[data-gate-progress]', (e) => e.getAttribute('aria-valuenow'))) === '100') break;
}
await hold(1.5); // "Put on headphones."
await page.click('[data-gate-enter]'); // the click is the user gesture (sound on)
await hold(3);
await blur(page);
{
  // A slow lemniscate across the screen.
  const total = 9 * FPS;
  for (let i = 0; i < total; i++) {
    const u = i / total;
    const a = u * Math.PI * 2 * 1.25;
    await page.mouse.move(960 + Math.sin(a) * 720, 620 + Math.sin(a * 2) * 200);
    await tick();
  }
}

// ─── 2. The acts, scrolled (≈20 s) ───────────────────────────────────────
await page.mouse.move(1500, 540);
const scrollFor = async (seconds, pxPerFrame) => {
  for (let i = 0; i < Math.round(seconds * FPS); i++) {
    await page.mouse.wheel(0, pxPerFrame);
    await tick();
  }
};
await scrollFor(1, 12);
await page.waitForTimeout(800); // motion libraries load (real time) on the first scroll
await scrollFor(6, 30); // act II: the piece and its cues
await scrollFor(3, 40);
{
  // Act III: walk the twelve notes with the slider.
  await page.evaluate(() => {
    const stage = document.querySelector('[data-act3-stage]');
    window.scrollTo(0, stage.getBoundingClientRect().top + window.scrollY + 10);
  });
  await hold(0.8);
  for (let n = 0; n < 12; n++) {
    await page.$eval('[data-note-slider]', (el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(v));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, n);
    await hold(0.45);
  }
}
{
  // Act IV — "Say your name", with an example name typed (deterministic voice).
  await page.evaluate(() => document.getElementById('your-turn').scrollIntoView());
  await hold(1.4);
  await page.click('[data-name-mode]');
  await hold(0.4);
  for (const ch of 'Valentina') {
    await page.keyboard.type(ch);
    await hold(0.09);
  }
  await hold(0.5);
  await page.click('[data-name-form] button[type=submit]');
  // The portrait is painted offscreen (virtual frames + real async work): not filmed.
  for (let i = 0; i < 4000; i++) {
    if (await page.$('[data-act="yourturn"][data-state="result"]')) break;
    await page.clock.runFor(16);
    await page.waitForTimeout(10);
  }
  await blur(page);
  await hold(4.5); // the portrait reveals itself with the voice
}
await page.evaluate(() => document.getElementById('rooms').scrollIntoView());
await hold(0.6);
await page.hover('.room >> nth=0');
await hold(1.4);
await page.hover('.room >> nth=1');
await hold(1.6);

// ─── 3. The platform: playing (≈16 s) ────────────────────────────────────
await open(page, `${BASE}/experience/`);
await stepUntil(page, '.xp-notice .cta');
await page.click('.xp-notice .cta');
await page.click('[role="tab"]:nth-child(2)');
await stepUntil(page, '.xp[data-stage="engine"]');
await page.mouse.move(960, 300);
await blur(page);
{
  // A short phrase (computer keys → C4…): [key, beats]
  const phrase = [
    ['KeyA', 1], ['KeyD', 1], ['KeyG', 1], ['KeyH', 2], ['KeyG', 1], ['KeyD', 1], ['KeyS', 2],
    ['KeyD', 1], ['KeyG', 1], ['KeyK', 1.5], ['KeyL', 0.5], ['KeyK', 2], ['KeyH', 1], ['KeyG', 3],
  ];
  const beat = 0.36;
  for (const [k, beats] of phrase) {
    await page.keyboard.press(k);
    await hold(beats * beat);
  }
  // A chord to finish.
  for (const k of ['KeyA', 'KeyD', 'KeyG']) await page.keyboard.press(k);
  await hold(2.5);
}

// ─── 4. Synesthetic Spaces (≈20 s) ───────────────────────────────────────
await open(page, `${BASE}/spaces/metro-cdmx/`);
await hold(1.2); // pre-screen
await page.click('.sp-pre__actions .cta');
await stepUntil(page, '.sp-bar', 30000);
await page.$eval('.sp-range--time', (el) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '9');
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.mouse.move(960, 200);
await blur(page);
await hold(1.5);
await page.keyboard.down('ArrowLeft');
await hold(1.4);
await page.keyboard.up('ArrowLeft');
await hold(4);
await page.keyboard.down('ArrowRight');
await hold(2.6);
await page.keyboard.up('ArrowRight');
await hold(4);
await page.click('button:has-text("Synesthesia only")');
await blur(page);
await hold(3);

// ─── 5. End card: the credits roll as the light goes out (≈6 s) ─────────
await open(page, `${BASE}/`); // same session: no gate
await page.mouse.move(960, 900);
await hold(1);
await page.evaluate(() => window.scrollTo(0, document.getElementById('credits').offsetTop));
for (let i = 0; i < 5 * FPS; i++) {
  await page.mouse.wheel(0, 14);
  await tick();
}
await browser.close();
process.stdout.write(`\n${frame} frames, ${notes.length} notes\n`);

// ─── Soundtrack: re-synthesize the logged notes (FM bell + reverb) ───────────
const SR = 48000;
const duration = frame / FPS + 1;
const L = new Float32Array(Math.ceil(duration * SR));
for (const n of notes) {
  const start = Math.floor(n.time * SR);
  const peak = (0.05 + 0.16 * n.v * n.v) * Math.min(1, Math.pow(260 / n.f, 0.18));
  const len = Math.floor(2.0 * SR);
  for (let i = 0; i < len && start + i < L.length; i++) {
    const t = i / SR;
    const env = t < 0.012 ? (t / 0.012) * peak : t < 0.362 ? peak * (0.28 + 0.72 * Math.exp(-(t - 0.012) / 0.15)) : peak * 0.28 * Math.exp(-(t - 0.362) / 0.275);
    const index = 1.1 * (0.4 + 0.6 * n.v) * (0.06 + 0.94 * Math.exp(-t / 0.117));
    L[start + i] += env * Math.sin(2 * Math.PI * n.f * t + index * Math.sin(2 * Math.PI * n.f * 3.5 * t));
  }
}
// Soft ambient pad under everything (A2 + E3), fading in and out.
for (let i = 0; i < L.length; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 3, (duration - t) / 3);
  L[i] += 0.018 * fade * (Math.sin(2 * Math.PI * 110 * t) + 0.6 * Math.sin(2 * Math.PI * 164.81 * t));
}
// Schroeder reverb (4 combs + 2 allpasses), slightly different per channel.
function reverb(x, offset) {
  const y = new Float32Array(x.length);
  for (const [d, g] of [[1557, 0.8], [1617, 0.79], [1491, 0.78], [1422, 0.77]]) {
    const D = d + offset;
    const buf = new Float32Array(D);
    let k = 0;
    let lp = 0;
    for (let i = 0; i < x.length; i++) {
      const out = buf[k];
      lp = out * 0.6 + lp * 0.4;
      buf[k] = x[i] + lp * g;
      y[i] += out * 0.25;
      k = (k + 1) % D;
    }
  }
  for (const [d, g] of [[225, 0.5], [556, 0.5]]) {
    const D = d + offset;
    const buf = new Float32Array(D);
    let k = 0;
    for (let i = 0; i < y.length; i++) {
      const bo = buf[k];
      const v = y[i] + bo * g;
      buf[k] = v;
      y[i] = bo - v * g;
      k = (k + 1) % D;
    }
  }
  return y;
}
const wetL = reverb(L, 0);
const wetR = reverb(L, 23);
let peak = 0;
const mixL = new Float32Array(L.length);
const mixR = new Float32Array(L.length);
for (let i = 0; i < L.length; i++) {
  mixL[i] = L[i] * 0.8 + wetL[i] * 0.35;
  mixR[i] = L[i] * 0.8 + wetR[i] * 0.35;
  peak = Math.max(peak, Math.abs(mixL[i]), Math.abs(mixR[i]));
}
const gain = peak > 0 ? 0.89 / peak : 1; // −1 dBFS
const wav = Buffer.alloc(44 + L.length * 4);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + L.length * 4, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(L.length * 4, 40);
for (let i = 0; i < L.length; i++) {
  wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mixL[i] * gain)) * 32767), 44 + i * 4);
  wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mixR[i] * gain)) * 32767), 46 + i * 4);
}
writeFileSync(`${OUT_DIR}soundtrack.wav`, wav);

// ─── Encode ───────────────────────────────────────────────────────────────
const out = `${OUT_DIR}croma-${new Date().toISOString().slice(0, 10)}-1080p.mp4`;
execFileSync(
  'ffmpeg',
  [
    '-y', '-loglevel', 'error',
    '-framerate', String(FPS), '-i', `${FRAMES}%06d.jpg`,
    '-i', `${OUT_DIR}soundtrack.wav`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
    out,
  ],
  { stdio: 'inherit' },
);
rmSync(FRAMES, { recursive: true, force: true });
console.log(`✓ ${out}`);
