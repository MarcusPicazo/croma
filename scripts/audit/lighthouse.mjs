/**
 * Lighthouse (mobile + desktop) for every route. Needs a running build:
 *   npm run build && npm run preview   →   npm run audit:lighthouse
 * Reports: audit-reports/lighthouse/*.html|json (gitignored); summary printed as Markdown.
 * Uses `npx lighthouse` and the local Chrome (set CHROME_PATH if needed).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BASE, REPORTS, ROUTES } from './routes.mjs';

const dir = fileURLToPath(new URL('lighthouse/', REPORTS));
mkdirSync(dir, { recursive: true });
const only = process.argv.slice(2);
const routes = only.length ? only : ROUTES;
const rows = [];
let failed = false;

for (const route of routes) {
  for (const preset of ['mobile', 'desktop']) {
    const name = `${route.replace(/\//g, '_') || '_'}${preset}`;
    const out = `${dir}${name}`;
    const args = ['--yes', 'lighthouse', BASE + route, '--quiet', '--output=json', '--output=html', `--output-path=${out}`, '--chrome-flags=--headless=new --no-sandbox'];
    if (preset === 'desktop') args.push('--preset=desktop');
    try {
      execFileSync('npx', args, { stdio: 'ignore' });
    } catch {
      rows.push(`| ${route} | ${preset} | error | | | | |`);
      failed = true;
      continue;
    }
    const r = JSON.parse(readFileSync(`${out}.report.json`, 'utf8'));
    const c = r.categories;
    const s = (k) => Math.round((c[k]?.score ?? 0) * 100);
    const a = r.audits;
    const scores = ['performance', 'accessibility', 'best-practices', 'seo'].map(s);
    if (scores.some((v) => v < 95)) failed = true;
    rows.push(
      `| ${route} | ${preset} | ${scores.join(' | ')} | ${a['largest-contentful-paint'].displayValue} · TBT ${a['total-blocking-time'].displayValue} · CLS ${a['cumulative-layout-shift'].displayValue} |`,
    );
    console.error(`${route} ${preset}: ${scores.join('/')}`);
  }
}
console.log('| Route | Device | Perf | A11y | Best pr. | SEO | LCP · TBT · CLS |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
console.log(rows.join('\n'));
process.exit(failed ? 1 : 0);
