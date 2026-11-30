import type { SpaceSource } from './player';
import type { SpaceMeta } from './types';

type NetInfo = { effectiveType?: string; downlink?: number; saveData?: boolean };

/**
 * Progressive loading policy: poster first (static HTML), then on "Enter" the
 * 2K video; 4K only on desktop with a fast connection. Scenes without hosted
 * video (or flagged as placeholder) use the in-browser placeholder.
 */
export function pickSource(meta: SpaceMeta): SpaceSource {
  const v = meta.video;
  if (!v['2k'] && !v['4k']) return { kind: 'procedural' };
  const net = (navigator as Navigator & { connection?: NetInfo }).connection;
  const fast = !net || (!net.saveData && net.effectiveType === '4g' && (net.downlink ?? 10) >= 8);
  const desktop = matchMedia('(pointer: fine)').matches && window.innerWidth >= 1280;
  if (v['4k'] && desktop && fast) return { kind: 'video', url: v['4k'] };
  return { kind: 'video', url: (v['2k'] ?? v['4k'])! };
}
