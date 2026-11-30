/**
 * SEO / social / PWA audit over the built site (dist/). No server needed:
 *   npm run build && npm run audit:seo
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRESS_DESCRIPTIONS, wordCount } from '../../src/i18n/press-descriptions.ts';

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const issues = [];
const notes = [];
const fail = (page, msg) => issues.push(`${page}: ${msg}`);

const pages = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f === 'index.html') pages.push(p);
  }
})(DIST);

const meta = (html, attr, key) => html.match(new RegExp(`<meta[^>]+${attr}="${key}"[^>]+content="([^"]*)"`))?.[1];
const linkAlt = (html) => [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => ({ lang: m[1], href: m[2] }));
const site = (() => {
  const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  return new URL(robots.match(/Sitemap: (\S+)/)[1]).origin;
})();
const toFile = (url) => {
  const u = new URL(url);
  return join(DIST, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
};

const indexable = [];
for (const file of pages) {
  const rel = '/' + file.slice(DIST.length).replace(/index\.html$/, '');
  const html = readFileSync(file, 'utf8');
  const noindex = /<meta name="robots" content="noindex/.test(html);
  if (!noindex) indexable.push(rel);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  if (title.length < 10 || title.length > 70) fail(rel, `title length ${title.length} (“${title}”)`);
  const desc = meta(html, 'name', 'description') ?? '';
  if (desc.length < 50 || desc.length > 170) fail(rel, `meta description length ${desc.length}`);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical || new URL(canonical).pathname !== rel) fail(rel, `canonical ${canonical}`);
  const lang = html.match(/<html lang="([^"]+)"/)?.[1];
  const expectedLang = rel.startsWith('/es/') ? 'es' : 'en';
  if (lang !== expectedLang) fail(rel, `<html lang="${lang}"> (expected ${expectedLang})`);
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) fail(rel, `${h1} <h1>`);
  for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'og:locale']) if (!meta(html, 'property', k)) fail(rel, `missing ${k}`);
  if (!meta(html, 'name', 'twitter:card')) fail(rel, 'missing twitter:card');
  const og = meta(html, 'property', 'og:image');
  if (og && !existsSync(join(DIST, new URL(og).pathname))) fail(rel, `og:image not found: ${new URL(og).pathname}`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch {
      fail(rel, 'invalid JSON-LD');
    }
  }
  if (!noindex) {
    const alts = linkAlt(html);
    for (const l of ['en', 'es', 'x-default']) if (!alts.some((a) => a.lang === l)) fail(rel, `missing hreflang ${l}`);
    // Reciprocity: every alternate must point back to this page.
    for (const a of alts.filter((x) => x.lang !== 'x-default')) {
      const target = toFile(a.href);
      if (!existsSync(target)) {
        fail(rel, `hreflang ${a.lang} → missing page ${new URL(a.href).pathname}`);
        continue;
      }
      const back = linkAlt(readFileSync(target, 'utf8'));
      if (!back.some((b) => new URL(b.href).pathname === rel)) fail(rel, `hreflang ${a.lang} not reciprocal`);
    }
  }
  if (!/rel="apple-touch-icon"/.test(html)) fail(rel, 'missing apple-touch-icon');
  if (!/rel="manifest"/.test(html)) fail(rel, 'missing manifest link');
}

// Sitemap vs indexable pages.
const sitemap = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
const inSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
for (const p of indexable) if (!inSitemap.includes(p)) fail('sitemap', `missing ${p}`);
for (const p of inSitemap) if (!indexable.includes(p)) fail('sitemap', `lists non-indexable ${p}`);
if (!readFileSync(join(DIST, 'robots.txt'), 'utf8').includes('Sitemap:')) fail('robots.txt', 'no Sitemap line');

// Manifest.
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
if (manifest.display !== 'standalone') fail('manifest', 'display is not standalone');
for (const k of ['name', 'short_name', 'start_url', 'theme_color', 'background_color', 'id']) if (!manifest[k]) fail('manifest', `missing ${k}`);
const sizes = manifest.icons.map((i) => i.sizes);
if (!sizes.includes('192x192') || !sizes.includes('512x512')) fail('manifest', 'needs 192 and 512 icons');
if (!manifest.icons.some((i) => i.purpose === 'maskable')) fail('manifest', 'no maskable icon');
for (const i of [...manifest.icons, ...(manifest.screenshots ?? [])]) if (!existsSync(join(DIST, i.src))) fail('manifest', `missing file ${i.src}`);
if (!manifest.screenshots?.some((s) => s.form_factor === 'wide') || !manifest.screenshots?.some((s) => s.form_factor === 'narrow')) fail('manifest', 'needs wide + narrow screenshots (richer install UI)');
for (const s of manifest.shortcuts ?? []) if (!existsSync(toFile(site + s.url))) fail('manifest', `shortcut target missing ${s.url}`);
if (!existsSync(join(DIST, 'sw.js'))) fail('pwa', 'no service worker');

// Press descriptions.
for (const l of ['en', 'es']) {
  const s = wordCount(PRESS_DESCRIPTIONS[l].short);
  const lg = wordCount(PRESS_DESCRIPTIONS[l].long);
  notes.push(`press ${l}: short ${s} words, long ${lg} words`);
  if (s !== 50) fail('press', `${l} short = ${s} words (target 50)`);
  if (lg !== 200) fail('press', `${l} long = ${lg} words (target 200)`);
}

console.log(`Checked ${pages.length} pages (${indexable.length} indexable), sitemap (${inSitemap.length} URLs), robots, manifest, SW.`);
notes.forEach((n) => console.log(`· ${n}`));
console.log(issues.length ? issues.map((i) => `- ${i}`).join('\n') : 'No issues.');
process.exit(issues.length ? 1 : 0);
