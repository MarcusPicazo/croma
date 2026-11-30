/**
 * Generates PWA icons + Open Graph image at build time.
 *
 * The mark is rendered procedurally — the same "rings of light" model as the
 * hero shader — with the 12 note colors of the synesthesia map arranged
 * around the circle (a chromatic color wheel). Swap the colors in
 * src/config/synesthesia-map.ts and the icons follow.
 *
 * Requires Node ≥ 22.18 (native TypeScript type stripping for the config imports).
 */
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import opentype from 'opentype.js';
import { BRAND } from '../src/config/brand.ts';
import { NOTE_COLORS, NOTE_NAMES } from '../src/config/synesthesia-map.ts';
import { SOUND_COLORS } from '../src/config/sound-colors.ts';

const OUT = fileURLToPath(new URL('../public/icons/', import.meta.url));

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255));
};
const WHEEL = NOTE_NAMES.map((n) => hex(NOTE_COLORS[n]));
const BG = hex(BRAND.colors.background);

/** Color on the chromatic wheel at angle a (radians), smoothly interpolated. */
function wheel(a) {
  const f = (((a / (2 * Math.PI)) % 1) + 1) % 1 * 12;
  const i = Math.floor(f);
  const t = f - i;
  const s = t * t * (3 - 2 * t);
  const c0 = WHEEL[i % 12];
  const c1 = WHEEL[(i + 1) % 12];
  return [0, 1, 2].map((k) => c0[k] + (c1[k] - c0[k]) * s);
}

/**
 * Renders the mark into an RGB buffer.
 * @param {number} w @param {number} h
 * @param {{ scale?: number, cx?: number, cy?: number, size?: number }} o
 */
function render(w, h, { scale = 1, cx = w / 2, cy = h / 2, size = Math.min(w, h) } = {}) {
  const buf = Buffer.alloc(w * h * 3);
  const rings = [
    { r: 0.34, a: 1.0, w: 0.0105 },
    { r: 0.255, a: 0.66, w: 0.009 },
    { r: 0.17, a: 0.42, w: 0.008 },
  ];
  const disp = 0.0032;
  const exposure = 2.1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - cx) / size;
      const dy = (y + 0.5 - cy) / size;
      const d = Math.hypot(dx, dy) / scale;
      const col = wheel(Math.atan2(dy, dx) + Math.PI / 2);
      const peak = Math.max(...col);
      const tint = col.map((c) => c * 0.82 + peak * 0.18);
      const light = [0, 0, 0];
      for (const ring of rings) {
        const offs = [ring.r + disp, ring.r, ring.r - disp];
        for (let k = 0; k < 3; k++) {
          const u = (d - offs[k]) / ring.w;
          light[k] += tint[k] * ring.a * Math.exp(-u * u);
        }
      }
      const core = 0.55 * Math.exp(-(d * d) / (0.022 * 0.022));
      const o = (y * w + x) * 3;
      for (let k = 0; k < 3; k++) {
        const v = 1 - Math.exp(-(light[k] + core * (0.5 + 0.5 * tint[k] / peak)) * exposure);
        const lin = BG[k] + (1 - BG[k]) * v;
        buf[o + k] = Math.round(Math.min(1, Math.max(0, lin ** (1 / 2.2))) * 255);
      }
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } });
}

/** Renders at 2× and downsamples for clean anti-aliasing. */
async function icon(file, px, opts = {}) {
  const ss = 2;
  const img = render(px * ss, px * ss, opts);
  await img.resize(px, px, { kernel: 'lanczos3' }).png({ compressionLevel: 9, palette: true, quality: 92, dither: 0.6 }).toFile(OUT + file);
}

const geistDir = fileURLToPath(new URL('../node_modules/geist/dist/fonts/geist-sans/', import.meta.url));
const fontPath = (w) => join(geistDir, `Geist-${w}.ttf`);
const fonts = {
  medium: opentype.parse((await readFile(fontPath('Medium'))).buffer),
  regular: opentype.parse((await readFile(fontPath('Regular'))).buffer),
};

/** Text → SVG path data, with tracking (em) and kerning. */
function textPath(font, text, x, y, size, tracking = 0) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  let pen = x;
  let d = '';
  glyphs.forEach((g, i) => {
    d += g.getPath(pen, y, size).toPathData(2);
    const next = glyphs[i + 1];
    const kern = next ? font.getKerningValue(g, next) : 0;
    pen += (g.advanceWidth + kern) * scale + tracking * size;
  });
  return { d, width: pen - x };
}

/** Open Graph image: rings of light on black + brand name + tagline. */
async function og(locale, file) {
  const W = 1200;
  const H = 630;
  const rings = await render(W, H, { size: 780, cx: W * 0.74, cy: H * 0.5 }).png().toBuffer();
  const name = textPath(fonts.medium, BRAND.name, 88, 318, 132, -0.045);
  const tagline = textPath(fonts.medium, BRAND.tagline[locale], 92, 392, 46, -0.03);
  const by =
    locale === 'es'
      ? `Una experiencia de sinestesia de ${BRAND.author.name}`
      : `A synesthesia experience by ${BRAND.author.name}`;
  const credit = textPath(fonts.regular, by, 92, 540, 24, -0.005);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="v" cx="0.22" cy="0.5" r="0.55">
        <stop offset="0" stop-color="#000" stop-opacity="0.75"/>
        <stop offset="1" stop-color="#000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#v)"/>
    <path d="${name.d}" fill="${BRAND.colors.foreground}"/>
    <path d="${tagline.d}" fill="${BRAND.colors.muted}"/>
    <path d="${credit.d}" fill="${BRAND.colors.subtle}"/>
  </svg>`;
  await sharp(rings)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .png({ compressionLevel: 9, palette: true, quality: 94, dither: 0.6 })
    .toFile(OUT + file);
}

/**
 * Posters for Synesthetic Spaces whose `meta.poster` is a generated path
 * (/icons/space-<slug>.jpg): a dark 2:1 equirectangular frame with glowing
 * rings at each event's real position (yaw → u, pitch → v) in its color.
 */
async function spacePosters() {
  const dir = fileURLToPath(new URL('../src/content/spaces/', import.meta.url));
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  await Promise.all(
    files.map(async (f) => {
      const scene = JSON.parse(await readFile(join(dir, f), 'utf8'));
      const poster = scene.meta?.poster ?? '';
      if (!poster.startsWith('/icons/space-')) return;
      const W = 1600;
      const H = 800;
      const rings = scene.events
        .map((e, i) => {
          const color = e.color ?? (e.note ? NOTE_COLORS[e.note] : SOUND_COLORS[e.type].color);
          const x = (0.5 + e.direction.yaw / 360) * W;
          const y = (0.5 - e.direction.pitch / 180) * H;
          const r = 34 + 46 * e.intensity;
          return [0, 1, 2]
            .map(
              (k) =>
                `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + k * 22).toFixed(1)}" fill="none" stroke="${color}" stroke-width="${(3 - k * 0.8).toFixed(1)}" opacity="${(0.95 - k * 0.28).toFixed(2)}" filter="url(#g)"/>`,
            )
            .concat(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 1.6).toFixed(1)}" fill="url(#c${i})"/>`)
            .join('');
        })
        .join('');
      const cores = scene.events
        .map((e, i) => {
          const color = e.color ?? (e.note ? NOTE_COLORS[e.note] : SOUND_COLORS[e.type].color);
          return `<radialGradient id="c${i}"><stop offset="0" stop-color="${color}" stop-opacity="0.35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
        })
        .join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#04050a"/><stop offset="0.5" stop-color="#0b0d15"/><stop offset="1" stop-color="#030303"/>
          </linearGradient>
          <filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
          ${cores}
        </defs>
        <rect width="${W}" height="${H}" fill="url(#bg)"/>
        <rect x="${W * 0.3}" y="${H * 0.545}" width="${W * 0.4}" height="3" fill="#ffd23f" opacity="0.35"/>
        <rect x="0" y="${H * 0.64}" width="${W}" height="1" fill="#ffffff" opacity="0.06"/>
        ${rings}
      </svg>`;
      const out = join(OUT, poster.replace('/icons/', ''));
      await sharp(Buffer.from(svg)).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
    }),
  );
}

await mkdir(OUT, { recursive: true });
await Promise.all([
  icon('icon-192.png', 192),
  icon('icon-512.png', 512),
  // Maskable: keep the mark inside the 80% safe zone.
  icon('icon-maskable-512.png', 512, { scale: 0.78 }),
  icon('apple-touch-icon.png', 180, { scale: 0.92 }),
  icon('favicon-32.png', 32, { scale: 1.2 }),
  og('en', 'og.png'),
  og('es', 'og-es.png'),
  spacePosters(),
]);
console.log('✓ icons generated in public/icons/');
