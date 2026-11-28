/**
 * One AudioContext for the whole page (synth, microphone analysis, file
 * playback). Browsers — iOS Safari in particular — only let it run after a
 * user gesture, so `unlockAudioOnGesture()` resumes it on the first
 * pointer/key interaction.
 */
let ctx: AudioContext | null = null;

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && 'AudioContext' in window;
}

export function getAudioContext(): AudioContext {
  ctx ??= new AudioContext({ latencyHint: 'interactive' });
  return ctx;
}

/** Resumes the context (must be called inside a user gesture on iOS). */
export async function resumeAudio(): Promise<AudioContext> {
  const c = getAudioContext();
  if (c.state !== 'running') {
    try {
      await c.resume();
    } catch {
      /* resumed on a later gesture */
    }
  }
  return c;
}

let unlockWired = false;
/** Resumes the shared context on every user gesture until it is running. */
export function unlockAudioOnGesture(): void {
  if (unlockWired || !audioSupported()) return;
  unlockWired = true;
  const events = ['pointerdown', 'keydown', 'touchend'] as const;
  const unlock = () => {
    if (!ctx) return; // nothing created yet: don't create a context needlessly
    if (ctx.state === 'running') {
      events.forEach((e) => window.removeEventListener(e, unlock, true));
      return;
    }
    void ctx.resume();
  };
  events.forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
}
