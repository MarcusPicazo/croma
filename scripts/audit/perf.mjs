/**
 * Runtime performance: fps (mean + 1% low) and long tasks while each
 * experience is actively used, plus the gzip size of every JS chunk.
 *   npm run build && npm run preview   →   npm run audit:perf
 *   HEADED=1 npm run audit:perf        # use your real GPU in a visible window
 * The GPU string is printed: numbers from a software renderer (SwiftShader)
 * are NOT representative of real devices.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { BASE } from './routes.mjs';

const headed = !!process.env.HEADED;
const browser = await chromium.launch({
  headless: !headed,
  args: headed ? [] : ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

const PROBE = () => {
  window.__perf = { frames: [], long: [] };
  let last = performance.now();
  const loop = (t) => {
    window.__perf.frames.push(t - last);
    last = t;
    window.__perf.raf = requestAnimationFrame(loop);
  };
  window.__perf.raf = requestAnimationFrame(loop);
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__perf.long.push(e.duration))).observe({ type: 'longtask', buffered: false });
  } catch {
    /* longtask unsupported */
  }
};
const READ = () => {
  cancelAnimationFrame(window.__perf.raf);
  const f = window.__perf.frames.slice(5).sort((a, b) => a - b);
  const mean = f.reduce((a, b) => a + b, 0) / Math.max(1, f.length);
  const p99 = f[Math.floor(f.length * 0.99)] ?? 0;
  return { fps: 1000 / mean, low1: 1000 / p99, frames: f.length, longTasks: window.__perf.long.length, longMs: window.__perf.long.reduce((a, b) => a + b, 0) };
};

async function gpu() {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) ?? 'no WebGL2';
  });
}

const results = [];

// Home: through the gate, then the cursor in the liquid light for 5 s.
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const renderer = await gpu();
await page.mouse.move(300, 500);
await page.click('[data-gate-enter]');
await page.waitForSelector('html[data-gate="done"]', { timeout: 60000 });
await page.waitForTimeout(800);
await page.evaluate(PROBE);
const t0 = Date.now();
for (let i = 0; Date.now() - t0 < 5000; i++) {
  await page.mouse.move(200 + ((i * 23) % 1000), 420 + Math.sin(i / 8) * 180);
  await page.waitForTimeout(16);
}
results.push({ scenario: 'Home — liquid light (cursor)', ...(await page.evaluate(READ)) });

// Home act II: the piece plays, five stems analysed and injected, 6 s.
await page.evaluate(() => window.scrollTo(0, document.getElementById('my-world').offsetTop + innerHeight));
await page.waitForTimeout(1000);
await page.evaluate(PROBE);
await page.waitForTimeout(6000);
results.push({ scenario: 'Home — act II (stems → fluid)', ...(await page.evaluate(READ)) });

// Experience: play notes for 5 s.
await page.goto(`${BASE}/experience/`, { waitUntil: 'networkidle' });
await page.click('.xp-notice .cta');
await page.click('[role="tab"]:nth-child(2)');
await page.waitForSelector('.xp[data-stage="engine"]');
await page.waitForTimeout(800);
await page.evaluate(PROBE);
const keys = ['KeyA', 'KeyD', 'KeyG', 'KeyJ', 'KeyH', 'KeyE', 'KeyK', 'KeyS'];
const t1 = Date.now();
for (let i = 0; Date.now() - t1 < 5000; i++) {
  await page.keyboard.press(keys[i % keys.length]);
  await page.waitForTimeout(120);
}
results.push({ scenario: '/experience (playing)', ...(await page.evaluate(READ)) });

// Spaces: play and turn for 6 s.
await page.goto(`${BASE}/spaces/metro-cdmx/`, { waitUntil: 'networkidle' });
await page.click('.sp-pre__actions .cta');
await page.waitForSelector('.sp-bar', { timeout: 30000 });
await page.$eval('.sp-range--time', (el) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '12');
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForTimeout(800);
await page.evaluate(PROBE);
await page.mouse.move(720, 300);
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(3000);
await page.keyboard.up('ArrowLeft');
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(3000);
await page.keyboard.up('ArrowRight');
results.push({ scenario: '/spaces scene (playing, turning)', ...(await page.evaluate(READ)) });

await browser.close();

console.log(`GPU: ${renderer}${/swiftshader/i.test(renderer) ? '  ⚠ software rendering — fps not representative' : ''}\n`);
console.log('| Scenario | fps (mean) | fps (1% low) | long tasks | long-task ms |');
console.log('| --- | --- | --- | --- | --- |');
for (const r of results) {
  console.log(`| ${r.scenario} | ${r.fps.toFixed(1)} | ${r.low1.toFixed(1)} | ${r.longTasks} | ${Math.round(r.longMs)} |`);
}

// Bundle sizes.
const dist = fileURLToPath(new URL('../../dist/_astro/', import.meta.url));
const chunks = readdirSync(dist)
  .filter((f) => f.endsWith('.js'))
  .map((f) => {
    const buf = readFileSync(dist + f);
    return { f, raw: statSync(dist + f).size, gz: gzipSync(buf).length };
  })
  .sort((a, b) => b.gz - a.gz);
console.log('\n| JS chunk | raw kB | gzip kB |\n| --- | --- | --- |');
for (const c of chunks) console.log(`| ${c.f} | ${(c.raw / 1024).toFixed(1)} | ${(c.gz / 1024).toFixed(1)} |`);
console.log(`| **total** | ${(chunks.reduce((a, c) => a + c.raw, 0) / 1024).toFixed(0)} | ${(chunks.reduce((a, c) => a + c.gz, 0) / 1024).toFixed(0)} |`);
