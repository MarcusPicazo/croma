/**
 * Sample "Say your name" portraits for the press kit / social posts, made by
 * the live site itself (its own Download buttons): post 4:5 (2160×2700) and
 * story 9:16 (1080×1920) for each sample.
 *
 *   npm run build && npm run preview          # terminal 1
 *   npm run press:portraits                   # terminal 2 → press-output/portraits/
 *
 * Samples: typed names, plus one sung name through a (fake) microphone, fed
 * from a generated WAV — the same path a real voice takes.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:4321';
const OUT = fileURLToPath(new URL('../../press-output/portraits/', import.meta.url));
const ARGS = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];

/** A sung three-syllable name (48 kHz mono WAV): "Ma-ri-na", rising then falling. */
function sungWav() {
  const rate = 48000;
  const syl = [
    [0.0, 0.32, 196, [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08]],
    [0.4, 0.3, 247, [1, 0.3, 0.15, 0.4, 0.35, 0.2, 0.1]],
    [0.78, 0.45, 220, [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08]],
  ];
  const n = Math.round(rate * 4.2);
  const data = new Int16Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate - 0.3;
    let v = 0;
    for (const [s, d, f, hs] of syl) {
      if (t < s || t > s + d) continue;
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, ((t - s) / d) * 1.2)), 0.6);
      ph += (2 * Math.PI * f * (1 + 0.01 * Math.sin(2 * Math.PI * 5.5 * t))) / rate;
      v = hs.reduce((acc, a, k) => acc + a * Math.sin((k + 1) * ph), 0) * 0.18 * env;
    }
    data[i] = Math.max(-1, Math.min(1, v)) * 32000;
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.byteLength, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.byteLength, 40);
  return Buffer.concat([header, Buffer.from(data.buffer)]);
}

async function portrait(browser, { locale, typed, sign }) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true, permissions: ['microphone'] });
  const page = await ctx.newPage();
  await page.goto(`${BASE}${locale === 'es' ? '/es/' : '/'}`);
  await page.click('[data-gate-silent]');
  await page.waitForSelector('html[data-gate="done"]');
  await page.evaluate(() => document.getElementById('your-turn').scrollIntoView());
  if (typed) {
    await page.click('[data-name-mode]');
    await page.fill('#act4-name', typed);
    await page.click('[data-name-form] button[type=submit]');
  } else {
    await page.focus('[data-name-hold]');
    await page.keyboard.press('Space'); // tap: records until 4 s
  }
  await page.waitForSelector('[data-act="yourturn"][data-state="result"]', { timeout: 300000 });
  if (sign) {
    await page.fill('[data-name-sign]', sign);
    await page.waitForTimeout(1200);
  }
  const name = (sign ?? typed).toLowerCase();
  const save = async (format) => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-name-download]')]);
    await dl.saveAs(`${OUT}croma-${name}-${format}.png`);
  };
  await save('post');
  await page.click(`.act4__formats input[value="story"] + span`);
  await page.waitForFunction(() => document.querySelector('[data-name-frame]')?.dataset.format === 'story', null, { timeout: 300000 });
  await page.waitForSelector('[data-name-download]:not([disabled])');
  await page.waitForTimeout(800);
  await save('story');
  const desc = await page.textContent('[data-name-desc]');
  await ctx.close();
  console.log(`✓ ${name}: ${desc}`);
  return `${name}: ${desc}`;
}

await mkdir(OUT, { recursive: true });
const wav = `${OUT}.sung-name.wav`; // removed at the end
await writeFile(wav, sungWav());
const lines = [];
const typedBrowser = await chromium.launch({ args: ARGS });
lines.push(await portrait(typedBrowser, { locale: 'en', typed: 'Valentina' }));
lines.push(await portrait(typedBrowser, { locale: 'en', typed: 'Kenji' }));
await typedBrowser.close();
const micBrowser = await chromium.launch({
  args: [...ARGS, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
});
lines.push(await portrait(micBrowser, { locale: 'es', sign: 'Marina' }));
await micBrowser.close();
await writeFile(`${OUT}descriptions.txt`, lines.join('\n') + '\n');
await rm(wav, { force: true });
