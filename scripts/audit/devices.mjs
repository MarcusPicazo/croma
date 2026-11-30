/**
 * Device-emulation smoke test (Chromium engine with device profiles and the
 * feature gaps of other browsers simulated). Catches layout overflow and
 * crashes when optional APIs are missing. It does NOT replace testing on real
 * Safari / Firefox / iOS — see docs/AUDIT.md → Compatibility.
 *   npm run build && npm run preview   →   node scripts/audit/devices.mjs
 */
import { chromium, devices } from 'playwright';
import { BASE } from './routes.mjs';

const PROFILES = [
  // name, context options, init script that removes APIs the real browser lacks
  ['iPhone 13 (Safari-like)', devices['iPhone 13'], () => {
    delete Navigator.prototype.requestMIDIAccess;
    delete window.requestIdleCallback;
    delete window.cancelIdleCallback;
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
    Object.defineProperty(Document.prototype, 'webkitFullscreenEnabled', { get: () => false });
    window.DeviceOrientationEvent.requestPermission = () => Promise.resolve('granted');
  }],
  ['Pixel 7 (Chrome Android)', devices['Pixel 7'], () => {}],
  ['iPad (gen 7)', devices['iPad (gen 7)'], () => {
    delete Navigator.prototype.requestMIDIAccess;
    delete window.requestIdleCallback;
  }],
  ['Desktop Firefox-like', { viewport: { width: 1366, height: 768 } }, () => {
    // No AudioListener AudioParams (forwardX…) in Firefox.
    for (const k of ['forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ', 'positionX', 'positionY', 'positionZ']) {
      Object.defineProperty(AudioListener.prototype, k, { get: () => undefined, configurable: true });
    }
    AudioListener.prototype.setOrientation = function () {};
  }],
  ['Desktop Safari-like', { viewport: { width: 1440, height: 900 } }, () => {
    delete Navigator.prototype.requestMIDIAccess;
    delete window.requestIdleCallback;
    delete window.cancelIdleCallback;
  }],
];

const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const rows = [];
const filter = process.argv[2];
for (const [name, opts, init] of PROFILES.filter(([n]) => !filter || n.includes(filter))) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const result = { name, pages: 0, overflow: [], flows: [] };
  for (const route of ['/', '/es/', '/experience/', '/spaces/', '/spaces/metro-cdmx/', '/about-project/', '/press/']) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 1) result.overflow.push(`${route} (+${ov}px)`);
    result.pages++;
  }
  // Flow: experience → Play → a note; MIDI button reports a state.
  await page.goto(`${BASE}/experience/`, { waitUntil: 'networkidle' });
  await page.click('.xp-notice .cta');
  await page.click('[role="tab"]:nth-child(2)');
  await (await page.$$('.xp-key'))[9]?.click();
  await page.click('text=Connect MIDI');
  await page.waitForTimeout(300);
  const midi = await page.$eval('.xp-play [role="status"]', (e) => e.textContent).catch(() => '—');
  result.flows.push(`MIDI: “${midi}”`);
  result.flows.push(`fullscreen button: ${(await page.$('button:has-text("Full screen")')) ? 'shown' : 'hidden'}`);
  // Flow: spaces → enter → player bar.
  await page.goto(`${BASE}/spaces/metro-cdmx/`, { waitUntil: 'networkidle' });
  await page.click('.sp-pre__actions .cta');
  const ok = await page.waitForSelector('.sp-bar', { timeout: 30000 }).then(() => true).catch(() => false);
  result.flows.push(`spaces player: ${ok ? 'ok' : 'FAILED'}`);
  result.flows.push(`motion toggle: ${(await page.$('button:has-text("Motion")')) ? 'shown' : 'hidden'}`);
  result.errors = errors;
  rows.push(result);
  await ctx.close();
}
await browser.close();
for (const r of rows) {
  console.log(`\n## ${r.name}\n- pages: ${r.pages}, horizontal overflow: ${r.overflow.length ? r.overflow.join(', ') : 'none'}`);
  r.flows.forEach((f) => console.log(`- ${f}`));
  console.log(`- page errors: ${r.errors.length ? r.errors.join(' | ') : 'none'}`);
}
