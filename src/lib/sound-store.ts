import { Synth } from '../engine/audio/Voice';

/**
 * Global sound state shared across islands (header button, hero canvas…).
 * Sound is OFF by default (autoplay policy); it can only be turned on by a
 * user gesture, which is when the AudioContext is created/resumed.
 */
type Listener = (enabled: boolean) => void;
type VolumeListener = (volume: number) => void;

const listeners = new Set<Listener>();
const volumeListeners = new Set<VolumeListener>();
let enabled = false;
let synth: Synth | null = null;
const VOLUME_KEY = 'croma:volume';
let volume = readVolume();

function readVolume(): number {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '');
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8;
  } catch {
    return 0.8;
  }
}

/** Global volume 0–1 (perceptual: callers square it for gain). Remembered on this device. */
export function getVolume(): number {
  return volume;
}

export function subscribeVolume(fn: VolumeListener): () => void {
  volumeListeners.add(fn);
  return () => volumeListeners.delete(fn);
}

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    /* private mode */
  }
  synth?.setVolume(volume);
  volumeListeners.forEach((fn) => fn(volume));
}

export function getSynth(): Synth | null {
  return synth;
}

export function isSoundOn(): boolean {
  return enabled;
}

export function subscribeSound(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Call from a click/keydown handler. */
export async function setSound(on: boolean): Promise<void> {
  if (on === enabled) return;
  enabled = on;
  listeners.forEach((fn) => fn(enabled));
  if (on) {
    if (!Synth.isSupported()) return;
    synth ??= new Synth();
    synth.setVolume(volume);
    try {
      await synth.enable();
    } catch {
      enabled = false;
      listeners.forEach((fn) => fn(enabled));
    }
  } else {
    await synth?.disable();
  }
}
