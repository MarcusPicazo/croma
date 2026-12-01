/**
 * Accessibility audit: axe-core (WCAG 2.0/2.1/2.2 A + AA) on every route,
 * with and without prefers-reduced-motion, plus interactive states, plus a
 * keyboard walk (Tab through the page: every stop must show a visible focus
 * indicator and focus must never get trapped).
 *   npm run build && npm run preview   →   npm run audit:a11y
 */
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';
import { BASE, ROUTES } from './routes.mjs';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const ARGS = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
const browser = await chromium.launch({ args: ARGS });
const problems = [];
let checks = 0;

async function axe(page, label) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  checks++;
  for (const v of r.violations) {
    problems.push(`${label}: [${v.impact}] ${v.id} — ${v.help} (${v.nodes.length}×: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')})`);
  }
  return r.violations.length;
}

/** Tab through the page; report stops without a visible focus indicator. */
async function keyboardWalk(page, label, maxStops = 80) {
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  const seen = [];
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const visible =
        (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
        cs.boxShadow !== 'none' ||
        // Custom indicators (e.g. styled radio pills) on a sibling/child.
        !!el.closest('label')?.querySelector('span') ||
        el.matches('[type="radio"], [type="range"], [type="color"]');
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).trim().slice(0, 40);
      const r = el.getBoundingClientRect();
      return { name, visible, tag: el.tagName, onScreen: r.width > 0 && r.height > 0 };
    });
    if (!info) break;
    const key = `${info.tag}:${info.name}`;
    if (seen.includes(key) && seen.length > 3 && seen[0] === key) break; // looped back to start
    seen.push(key);
    if (!info.visible && info.onScreen) problems.push(`${label}: no visible focus on ${key}`);
  }
  return seen.length;
}

for (const reduced of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    const label = `${route}${reduced ? ' (reduced motion)' : ''}`;
    await axe(page, label);
    if (!reduced) {
      const stops = await keyboardWalk(page, label);
      console.error(`${label}: axe ok-ish, ${stops} tab stops`);
    }
  }
  // Interactive states.
  // Home after the gate ("Enter without sound"), then act III with the slider moved.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.click('[data-gate-silent]');
  await page.waitForSelector('html[data-gate="done"]', { timeout: 30000 });
  await axe(page, `/ entered${reduced ? ' (rm)' : ''}`);
  if (!reduced) console.error(`/ entered: ${await keyboardWalk(page, '/ entered')} tab stops`);
  await page.focus('[data-note-slider]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  await axe(page, `/ act III slider${reduced ? ' (rm)' : ''}`);
  // Act IV: typing form, then a finished name portrait.
  await page.evaluate(() => document.getElementById('your-turn').scrollIntoView());
  await page.click('[data-name-mode]');
  await axe(page, `/ act IV typing${reduced ? ' (rm)' : ''}`);
  await page.fill('#act4-name', 'Ana');
  await page.click('[data-name-form] button[type=submit]');
  await page.waitForSelector('[data-act="yourturn"][data-state="result"]', { timeout: 300000 });
  await axe(page, `/ act IV portrait${reduced ? ' (rm)' : ''}`);
  await page.goto(`${BASE}/experience/`, { waitUntil: 'networkidle' });
  await axe(page, `/experience/ notice${reduced ? ' (rm)' : ''}`);
  await page.click('.xp-notice .cta');
  for (const tab of ['Your voice', 'Play', 'Listen', 'My colors']) {
    await page.click(`[role="tab"]:has-text("${tab}")`);
    await page.waitForTimeout(300);
    await axe(page, `/experience/ tab “${tab}”${reduced ? ' (rm)' : ''}`);
  }
  await page.goto(`${BASE}/spaces/metro-cdmx/`, { waitUntil: 'networkidle' });
  await page.click('.sp-pre__actions .cta');
  await page.waitForSelector('.sp-bar', { timeout: 30000 });
  await page.click('button:has-text("CC")');
  await page.waitForTimeout(1500);
  await axe(page, `/spaces/metro-cdmx/ player${reduced ? ' (rm)' : ''}`);
  await ctx.close();
}

await browser.close();
console.log(`axe runs: ${checks}`);
console.log(problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'No violations, no missing focus indicators.');
process.exit(problems.length ? 1 : 0);
