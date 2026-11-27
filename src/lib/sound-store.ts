import { Synth } from '../engine/audio/Voice';

/**
 * Global sound state shared across islands (header button, hero canvas…).
 * Sound is OFF by default (autoplay policy); it can only be turned on by a
 * user gesture, which is when the AudioContext is created/resumed.
 */
type Listener = (enabled: boolean) => void;

const listeners = new Set<Listener>();
let enabled = false;
let synth: Synth | null = null;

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
