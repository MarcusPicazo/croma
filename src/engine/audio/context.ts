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

type AudioSessionType = 'auto' | 'playback' | 'play-and-record' | 'ambient' | 'transient' | 'transient-solo';
type NavigatorWithSession = Navigator & { audioSession?: { type: AudioSessionType } };

/**
 * iOS Safari (16.4+): Web Audio is silenced by the ringer switch unless the
 * page's audio session is "playback". The mic needs "play-and-record".
 */
export function setAudioSession(type: AudioSessionType): void {
  const session = (navigator as NavigatorWithSession).audioSession;
  if (session && session.type !== type) {
    try {
      session.type = type;
    } catch {
      /* unsupported value on this platform */
    }
  }
}

/** Resumes the context (must be called inside a user gesture on iOS). */
export async function resumeAudio(): Promise<AudioContext> {
  const session = (navigator as NavigatorWithSession).audioSession;
  if (session && session.type === 'auto') setAudioSession('playback');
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
