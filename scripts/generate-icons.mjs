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
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BRAND } from '../src/config/brand.ts';
import { NOTE_COLORS, NOTE_NAMES } from '../src/config/synesthesia-map.ts';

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

async function og() {
  const W = 1200;
  const H = 630;
  const img = render(W, H, { size: H * 1.25, cx: W / 2, cy: H / 2 });
  await img.png({ compressionLevel: 9, palette: true, quality: 92, dither: 0.6 }).toFile(OUT + 'og.png');
}

await mkdir(OUT, { recursive: true });
await Promise.all([
  icon('icon-192.png', 192),
  icon('icon-512.png', 512),
  // Maskable: keep the mark inside the 80% safe zone.
  icon('icon-maskable-512.png', 512, { scale: 0.78 }),
  icon('apple-touch-icon.png', 180, { scale: 0.92 }),
  icon('favicon-32.png', 32, { scale: 1.2 }),
  og(),
]);
console.log('✓ icons generated in public/icons/');
