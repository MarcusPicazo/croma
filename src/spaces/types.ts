import type { NoteName } from '../config/synesthesia-map';
import type { SoundShape, SoundType } from '../config/sound-colors';

export type Lang = 'en' | 'es';
export interface Localized {
  en: string;
  es: string;
}

export interface SpaceEvent {
  id: string;
  start: number;
  end: number;
  type: SoundType;
  direction: { yaw: number; pitch: number };
  note?: NoteName;
  octave?: number;
  color?: string;
  intensity: number;
  shape?: SoundShape;
  label?: Localized;
}

export interface SpaceMeta {
  title: Localized;
  location: Localized;
  description: Localized;
  credits: Localized;
  duration: number;
  order: number;
  video: { '2k': string | null; '4k': string | null; audio: 'stereo' | 'foa-ambix' | 'none' };
  placeholder: 'metro-procedural' | null;
  poster: string;
  initialView: { yaw: number; pitch: number };
}

export interface SpaceScene {
  slug: string;
  meta: SpaceMeta;
  events: SpaceEvent[];
}
