import { useEffect, useId, useRef, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface Props {
  label: string;
  iosInstructions: string;
}

type Mode = 'hidden' | 'prompt' | 'ios';

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Discreet "Install app" control. Renders nothing unless the browser supports
 * installation (beforeinstallprompt) or the device is iOS (manual instructions).
 */
export default function InstallButton({ label, iosInstructions }: Props) {
  const [mode, setMode] = useState<Mode>('hidden');
  const [open, setOpen] = useState(false);
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const id = useId();

  useEffect(() => {
    if (isStandalone()) return;
    if (isIOS()) setMode('ios');

    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred.current = e as BeforeInstallPromptEvent;
      setMode('prompt');
    };
    const onInstalled = () => {
      deferred.current = null;
      setMode('hidden');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (mode === 'hidden') return null;

  if (mode === 'prompt') {
    return (
      <button
        type="button"
        className="install-btn"
        onClick={async () => {
          const e = deferred.current;
          if (!e) return;
          await e.prompt();
          const { outcome } = await e.userChoice;
          if (outcome === 'accepted') setMode('hidden');
          deferred.current = null;
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="install-ios">
      <button type="button" className="install-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      <p id={id} className="install-ios__note" hidden={!open}>
        {iosInstructions}
      </p>
    </div>
  );
}
