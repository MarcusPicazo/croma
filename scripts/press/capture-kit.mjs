/**
 * Deterministic capture helpers for press screenshots and the submission video.
 *
 * Pages run on a virtual clock (Playwright `page.clock`): animation frames,
 * timers and performance.now() only advance when we step them. Every captured
 * frame is therefore complete and evenly spaced, no matter how slow the GPU
 * (or CPU-only WebGL) is — a 60 fps video can be rendered on any machine.
 * AudioContext.currentTime is tied to the same virtual clock so audio-driven
 * timelines (Synesthetic Spaces) stay in sync with the picture.
 */
export const LAUNCH_ARGS = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];

/** Call right after creating the page, before navigating. */
export async function installVirtualClock(page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.addInitScript(() => {
    // Audio timelines follow the virtual clock too (capture is silent anyway).
    const t0 = performance.now();
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
      configurable: true,
      get() {
        return (performance.now() - t0) / 1000;
      },
    });
  });
}

/**
 * Freezes the virtual clock (call after each navigation). From then on time
 * only moves with `advance()` / `sweep()` / `stepUntil()`.
 */
export async function freeze(page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(now + 20));
}

/** Navigates and freezes the clock once the page has loaded. */
export async function open(page, url) {
  await page.goto(url, { waitUntil: 'load' });
  await freeze(page);
}

/** Advance the virtual clock by `ms` in frame-sized steps (lets rAF loops run). */
export async function advance(page, ms, frameMs = 1000 / 60) {
  let left = ms;
  while (left > 0) {
    const step = Math.min(frameMs, left);
    await page.clock.runFor(step);
    left -= step;
  }
}

/** Moves the mouse along a polyline, advancing one frame per step. */
export async function sweep(page, points, { steps = 12, frameMs = 1000 / 60, onFrame } = {}) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    for (let s = 1; s <= steps; s++) {
      await page.mouse.move(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps);
      await page.clock.runFor(frameMs);
      if (onFrame) await onFrame();
    }
  }
}

/** Waits (in virtual time) until a selector matches, stepping frames. */
export async function stepUntil(page, selector, maxMs = 15000) {
  for (let t = 0; t < maxMs; t += 50) {
    if (await page.$(selector)) return true;
    await page.clock.runFor(50);
  }
  return false;
}

export async function blur(page) {
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
}
