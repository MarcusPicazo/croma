import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { NOTE_NAMES } from './config/synesthesia-map';
import { SOUND_TYPES } from './config/sound-colors';

const localized = z.object({ en: z.string(), es: z.string() });
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/**
 * Synesthetic Spaces scenes: src/content/spaces/<slug>.json
 * Validated at build time — a malformed scene fails `npm run build`.
 */
const spaces = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/spaces' }),
  schema: z.object({
    meta: z.object({
      title: localized,
      location: localized,
      description: localized,
      credits: localized,
      /** Seconds. For video scenes it should match the video length. */
      duration: z.number().positive(),
      /** Sort order in the gallery (lower first). */
      order: z.number().default(0),
      video: z.object({
        /** 2K (2048×1024 or 2560×1280) H.264 MP4 URL, or null while not hosted yet. */
        '2k': z.string().url().nullable(),
        /** 4K (3840×1920) URL — desktop on a fast connection only. */
        '4k': z.string().url().nullable(),
        /** Audio layout of the video: stereo, or first-order ambisonics (AmbiX, 4 ch). */
        audio: z.enum(['stereo', 'foa-ambix', 'none']),
      }),
      /** In-browser generated scene used until a real recording is hosted. */
      placeholder: z.enum(['metro-procedural']).nullable(),
      /** Poster image (equirectangular or 16:9), shown first. */
      poster: z.string(),
      initialView: z.object({ yaw: z.number(), pitch: z.number() }).default({ yaw: 0, pitch: 0 }),
    }),
    events: z.array(
      z.object({
        id: z.string(),
        start: z.number().nonnegative(),
        end: z.number().positive(),
        type: z.enum(SOUND_TYPES),
        /** Degrees. yaw: 0 = initial forward, + = right. pitch: + = up. */
        direction: z.object({ yaw: z.number().min(-180).max(180), pitch: z.number().min(-90).max(90) }),
        /** Musical events: color from the synesthesia map. */
        note: z.enum(NOTE_NAMES).optional(),
        octave: z.number().int().min(0).max(8).optional(),
        /** Explicit color override (else note color, else sound-colors). */
        color: hex.optional(),
        /** 0…1 */
        intensity: z.number().min(0).max(1),
        shape: z.enum(['rings', 'glow', 'sparkle', 'burst']).optional(),
        /** Caption text (else the sound type's name). */
        label: localized.optional(),
      }),
    ),
  }),
});

export const collections = { spaces };
