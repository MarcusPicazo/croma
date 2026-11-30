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

// 01 — Hero with a trail of ripples.
await open(page, `${BASE}/`);
await page.mouse.move(240, 600);
await stepUntil(page, '[data-hero][data-state="live"]');
await advance(page, 1500);
await sweep(page, [
  [240, 600],
  [480, 470],
  [720, 560],
  [980, 430],
  [1220, 540],
], { steps: 16 });
await advance(page, 500);
await shot(page, '01-hero.jpg');

// Motion (GSAP/Lenis) boots on the first scroll.
await page.mouse.wheel(0, 120);
await advance(page, 800);
await page.waitForTimeout(800); // dynamic imports resolve in real time
await advance(page, 400);

// 02 — "What is synesthesia?" with words lit.
await page.evaluate(() => {
  // Statement just below the header: shows the word-by-word reveal in progress.
  const el = document.querySelector('[data-words]');
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 110);
});
await advance(page, 2400);
await shot(page, '02-synesthesia.jpg');

// 03 — Story + twelve-note keyboard with ripples.
await scrollTo(page, 'about', 0);
await advance(page, 800);
const keys = await page.$$('.kb__key');
for (const i of [0, 4, 7, 9, 11]) {
  await keys[i]?.hover();
  await advance(page, 140);
}
await advance(page, 300);
await shot(page, '03-keyboard.jpg');

// 04 — How it works, last step (color).
await scrollTo(page, 'how', 1.75);
await advance(page, 1200);
await shot(page, '04-how-it-works.jpg');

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
await sharp(`${OUT}01-hero.jpg`).resize(1280, 720).jpeg({ quality: 82 }).toFile(`${OUT}manifest-wide.jpg`);
const phone = await browser.newContext({ ...devices['iPhone 13'] });
const mp = await phone.newPage();
await installVirtualClock(mp);
await open(mp, `${BASE}/`);
await mp.touchscreen.tap(195, 560);
await stepUntil(mp, '[data-hero][data-state="live"]');
await advance(mp, 1400);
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
