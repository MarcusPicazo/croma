import { getCollection } from 'astro:content';
import type { SpaceScene } from './types';

/** All scenes (server-side only), sorted by `meta.order`. */
export async function getScenes(): Promise<SpaceScene[]> {
  const entries = await getCollection('spaces');
  return entries
    .map((e) => ({ slug: e.id, meta: e.data.meta, events: e.data.events }) as SpaceScene)
    .sort((a, b) => a.meta.order - b.meta.order);
}

export const captionFile = (slug: string, lang: 'en' | 'es') => `/spaces/captions/${slug}.${lang}.vtt`;
