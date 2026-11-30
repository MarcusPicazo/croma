/**
 * Press screenshots (2880×1620 JPEG) + PWA manifest screenshots, captured from
 * a running build on a virtual clock (see capture-kit.mjs), so every ripple is
 * rendered exactly as it looks live — even on machines without a GPU.
 *
 *   npm run build && npm run preview         # terminal 1
 *   npm run press:screenshots                # terminal 2 (BASE=http://localhost:4321)
 *
 * Output: public/press/screens/*.jpg (committed). Re-run after color/design changes.
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import sharp from 'sharp';
import { LAUNCH_ARGS, advance, blur, installVirtualClock, open, stepUntil, sweep } from './capture-kit.mjs';

const BASE = process.env.BASE ?? 'http://localhost:4321';
const OUT = fileURLToPath(new URL('../../public/press/screens/', import.meta.url));

async function shot(page, name) {
  await blur(page);
  await page.screenshot({ path: `${OUT}${name}`, type: 'jpeg', quality: 88 });
  console.log('✓', name);
}

/** Loads light and sound behind the gate (OfflineAudioContext renders in real time). */
async function passGateLoading(page) {
  await page.mouse.move(720, 600);
  for (let i = 0; i < 400; i++) {
    await advance(page, 50);
    await page.waitForTimeout(30);
    if ((await page.$eval('[data-gate-progress]', (e) => e.getAttribute('aria-valuenow'))) === '100') return;
  }
}

async function scrollTo(page, id, extraVh = 0) {
  await page.evaluate(
    ({ id, extraVh }) => {
      const el = document.getElementById(id);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + extraVh * window.innerHeight);
    },
    { id, extraVh },
  );
  await advance(page, 1600); // let Lenis/ScrollTrigger settle and reveals finish
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: LAUNCH_ARGS });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await installVirtualClock(page);

// 01 — The gate: "Put on headphones.", the line of color full.
await open(page, `${BASE}/`);
await passGateLoading(page);
await shot(page, '01-gate.jpg');

// 02 — Act I: the phrase lit, liquid light pushed by the cursor.
await page.click('[data-gate-silent]');
await advance(page, 2400);
await page.evaluate(() => document.querySelectorAll('[data-phrase] .w').forEach((w) => w.classList.add('is-lit')));
await advance(page, 600);
await sweep(page, [
  [240, 620],
  [520, 520],
  [820, 640],
  [1100, 500],
  [1300, 600],
], { steps: 20 });
await advance(page, 900);
await shot(page, '02-silence.jpg');

// 03 — Act III: physics vs. Marcus for A4 (slider), light on both halves.
await page.evaluate(() => {
  const stage = document.querySelector('[data-act3-stage]');
  window.scrollTo(0, stage.getBoundingClientRect().top + window.scrollY + window.innerHeight * 2.5);
});
await advance(page, 600);
await page.$eval('[data-note-slider]', (el) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '9');
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await advance(page, 1400);
await shot(page, '03-physics.jpg');

// 04 — The rooms: two doors leaking their colors.
await scrollTo(page, 'rooms', 0.1);
await page.hover('.room >> nth=1');
await advance(page, 1600);
await shot(page, '04-rooms.jpg');

// 05 — Platform: a melody on the on-screen piano.
await open(page, `${BASE}/experience/`);
await stepUntil(page, '.xp-notice .cta');
await page.click('.xp-notice .cta');
await page.click('[role="tab"]:nth-child(2)');
await stepUntil(page, '.xp[data-stage="engine"]');
await advance(page, 800);
await page.mouse.move(720, 300);
for (const k of ['KeyA', 'KeyD', 'KeyG', 'KeyJ', 'KeyH', 'KeyE', 'KeyK']) {
  await page.keyboard.press(k);
  await advance(page, 170);
}
await advance(page, 350);
await shot(page, '05-experience.jpg');

// 06 — Synesthetic Spaces: train arriving + brakes, looking toward the tunnel.
await open(page, `${BASE}/spaces/metro-cdmx/`);
await page.click('.sp-pre__actions .cta');
await stepUntil(page, '.sp-bar', 30000);
await page.$eval('.sp-range--time', (el) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '15');
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.mouse.move(720, 120);
await page.keyboard.down('ArrowLeft');
await advance(page, 650);
await page.keyboard.up('ArrowLeft');
await advance(page, 1800);
await shot(page, '06-spaces.jpg');

// PWA manifest screenshots (install UI on Android/desktop): wide 16:9 + narrow.
await sharp(`${OUT}02-silence.jpg`).resize(1280, 720).jpeg({ quality: 82 }).toFile(`${OUT}manifest-wide.jpg`);
const phone = await browser.newContext({ ...devices['iPhone 13'] });
const mp = await phone.newPage();
await installVirtualClock(mp);
await open(mp, `${BASE}/`);
await passGateLoading(mp);
await mp.tap('[data-gate-silent]');
await advance(mp, 2400);
for (const [x, y] of [
  [70, 520],
  [150, 600],
  [240, 500],
  [320, 580],
]) {
  await mp.touchscreen.tap(x, y);
  await advance(mp, 260);
}
await advance(mp, 300);
await blur(mp);
await mp.screenshot({ path: `${OUT}manifest-narrow.jpg`, type: 'jpeg', quality: 82 });
console.log('✓ manifest-wide.jpg, manifest-narrow.jpg');

await browser.close();
