/**
 * The portrait's signature: the name, the dominant note, the date and the
 * credit — set in Geist, quiet, at the bottom (above Instagram's UI in stories).
 */
export interface SignatureText {
  name: string;
  /** e.g. "A3 · 220 Hz" */
  note: string;
  /** Color of the dominant note (hex). */
  accent: string;
  date: string;
  credit: string;
}

export type PortraitFormatId = 'post' | 'story';

export const FORMATS: Record<PortraitFormatId, { width: number; height: number; top: number; bottom: number }> = {
  /** Instagram post 4:5. */
  post: { width: 2160, height: 2700, top: 0.1, bottom: 0.72 },
  /** Stories / reels 9:16 (Instagram's UI covers ≈ 14% top and ≈ 20% bottom). */
  story: { width: 1080, height: 1920, top: 0.18, bottom: 0.66 },
};

const FONT = "'Geist', 'Geist Fallback', -apple-system, BlinkMacSystemFont, system-ui, sans-serif";

export async function ensureFonts(): Promise<void> {
  try {
    await Promise.all([document.fonts.load(`500 100px Geist`), document.fonts.load(`400 40px Geist`)]);
  } catch {
    /* fallback fonts are fine */
  }
}

/** Draws the signature on top of the light. `alpha` fades it in (video). */
export function drawSignature(ctx: CanvasRenderingContext2D, format: PortraitFormatId, text: SignatureText, alpha = 1): void {
  const { width: W, height: H } = FORMATS[format];
  const story = format === 'story';
  const m = W * (story ? 0.085 : 0.075);
  ctx.save();
  ctx.globalAlpha = alpha;

  // A gentle floor of black under the text (the light stays untouched above).
  const fade = ctx.createLinearGradient(0, H * (story ? 0.6 : 0.66), 0, H);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,0.78)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, H * (story ? 0.6 : 0.66), W, H);

  const nameY = H * (story ? 0.74 : 0.84);
  let size = W * (story ? 0.105 : 0.088);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f5f5f7';
  ctx.font = `500 ${size}px ${FONT}`;
  // Long names shrink to fit.
  while (ctx.measureText(text.name).width > W - 2 * m && size > W * 0.04) {
    size *= 0.92;
    ctx.font = `500 ${size}px ${FONT}`;
  }
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(-0.045 * size).toFixed(1)}px`;
  ctx.fillText(text.name, m, nameY);
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';

  // Dominant note in its color, then the date.
  const small = W * (story ? 0.034 : 0.026);
  const lineY = nameY + small * 2.1;
  const dot = small * 0.36;
  ctx.fillStyle = text.accent;
  ctx.shadowColor = text.accent;
  ctx.shadowBlur = small * 0.9;
  ctx.beginPath();
  ctx.arc(m + dot, lineY - small * 0.34, dot, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.font = `500 ${small}px ${FONT}`;
  ctx.fillText(text.note, m + dot * 3.4, lineY);
  const noteW = ctx.measureText(text.note).width;
  ctx.fillStyle = 'rgba(245,245,247,0.62)';
  ctx.font = `400 ${small}px ${FONT}`;
  ctx.fillText(`·  ${text.date}`, m + dot * 3.4 + noteW + small * 0.6, lineY);

  // Credit, small, bottom right.
  const credit = W * (story ? 0.026 : 0.02);
  ctx.font = `400 ${credit}px ${FONT}`;
  ctx.fillStyle = 'rgba(245,245,247,0.55)';
  ctx.textAlign = 'right';
  ctx.fillText(text.credit, W - m, story ? H * 0.82 : H - m * 0.62);
  ctx.restore();
}
