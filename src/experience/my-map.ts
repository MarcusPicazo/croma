import { BRAND } from '../config/brand';
import { NOTE_NAMES, SYNESTHESIA_MAP } from '../config/synesthesia-map';

const KEY = 'croma:my-map:v1';
const HEX = /^#[0-9a-f]{6}$/i;

export const MARCUS_MAP: readonly string[] = NOTE_NAMES.map((n) => SYNESTHESIA_MAP.notes[n].toLowerCase());

/** A neutral starting point for a new personal map (soft greys), so the user paints their own. */
export const BLANK_MAP: readonly string[] = NOTE_NAMES.map((_, i) => {
  const v = (110 + i * 9).toString(16).padStart(2, '0');
  return `#${v}${v}${v}`;
});

export interface StoredMap {
  colors: string[];
  name: string;
}

function valid(colors: unknown): colors is string[] {
  return Array.isArray(colors) && colors.length === 12 && colors.every((c) => typeof c === 'string' && HEX.test(c));
}

/** Reads the saved map; storage can be unavailable (private mode, blocked) — never throws. */
export function loadMap(): StoredMap | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<StoredMap>;
    if (!valid(data.colors)) return null;
    return { colors: data.colors.map((c) => c.toLowerCase()), name: typeof data.name === 'string' ? data.name : '' };
  } catch {
    return null;
  }
}

/** Returns false if it couldn't be saved (the map still works for this visit). */
export function saveMap(map: StoredMap): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function exportMapJson(map: StoredMap): Blob {
  const data = {
    format: 'croma-synesthesia-map',
    version: 1,
    createdAt: new Date().toISOString(),
    name: map.name || undefined,
    notes: Object.fromEntries(NOTE_NAMES.map((n, i) => [n, map.colors[i]])),
    reference: { author: BRAND.author.name, notes: Object.fromEntries(NOTE_NAMES.map((n, i) => [n, MARCUS_MAP[i]])) },
  };
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}

export interface FingerprintText {
  title: string;
  /** Localized note names, C → B. */
  noteNames: readonly string[];
  footer: string;
}

/**
 * "Synesthetic fingerprint": a 1080×1350 PNG composed from the user's 12
 * colors — a chromatic wheel of glowing arcs (C at the top, clockwise), the
 * optional name, a legend of swatches and the Croma signature.
 */
export async function renderFingerprint(map: StoredMap, text: FingerprintText): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  await Promise.all([
    document.fonts?.load('500 64px Geist').catch(() => undefined),
    document.fonts?.load('400 24px Geist').catch(() => undefined),
  ]);
  const font = (weight: number, size: number) => `${weight} ${size}px Geist, system-ui, sans-serif`;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = 560;
  ctx.globalCompositeOperation = 'lighter';
  // Three concentric rings of 12 arcs, like ripples; outer ring brightest.
  const rings = [
    { r: 330, w: 10, a: 1 },
    { r: 262, w: 7, a: 0.62 },
    { r: 196, w: 5, a: 0.38 },
  ];
  const seg = (Math.PI * 2) / 12;
  for (const ring of rings) {
    for (let i = 0; i < 12; i++) {
      const start = -Math.PI / 2 + i * seg - seg / 2 + 0.03;
      const end = start + seg - 0.06;
      ctx.strokeStyle = map.colors[i]!;
      ctx.globalAlpha = ring.a;
      ctx.lineCap = 'round';
      ctx.shadowColor = map.colors[i]!;
      ctx.shadowBlur = 38;
      ctx.lineWidth = ring.w;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r, start, end);
      ctx.stroke();
    }
  }
  // Soft core blending all colors.
  ctx.shadowBlur = 0;
  for (let i = 0; i < 12; i++) {
    const ang = -Math.PI / 2 + i * seg;
    const x = cx + Math.cos(ang) * 60;
    const y = cy + Math.sin(ang) * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 120);
    g.addColorStop(0, map.colors[i]!);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = g;
    ctx.fillRect(cx - 200, cy - 200, 400, 400);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // Note labels around the wheel.
  ctx.font = font(500, 24);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const ang = -Math.PI / 2 + i * seg;
    ctx.fillStyle = 'rgba(245,245,247,0.7)';
    ctx.fillText(text.noteNames[i] ?? NOTE_NAMES[i]!, cx + Math.cos(ang) * 392, cy + Math.sin(ang) * 392);
  }

  // Title + name.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8e8e93';
  ctx.font = font(500, 26);
  ctx.fillText(text.title.toUpperCase(), 80, 110);
  if (map.name.trim()) {
    ctx.fillStyle = '#f5f5f7';
    ctx.font = font(500, 64);
    ctx.fillText(map.name.trim().slice(0, 28), 80, 180);
  }

  // Legend: 12 swatches with hex.
  const top = 1020;
  const colW = (W - 160) / 6;
  ctx.font = font(400, 20);
  for (let i = 0; i < 12; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 80 + col * colW;
    const y = top + row * 84;
    ctx.fillStyle = map.colors[i]!;
    ctx.beginPath();
    ctx.arc(x + 14, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5f5f7';
    ctx.fillText(text.noteNames[i] ?? NOTE_NAMES[i]!, x + 40, y - 4);
    ctx.fillStyle = '#8e8e93';
    ctx.fillText(map.colors[i]!.toUpperCase(), x + 40, y + 22);
  }

  // Signature.
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(80, H - 120, W - 160, 1);
  ctx.fillStyle = '#f5f5f7';
  ctx.font = font(600, 30);
  ctx.fillText(BRAND.name, 80, H - 66);
  ctx.fillStyle = '#8e8e93';
  ctx.font = font(400, 22);
  ctx.textAlign = 'right';
  ctx.fillText(text.footer, W - 80, H - 68);

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}
