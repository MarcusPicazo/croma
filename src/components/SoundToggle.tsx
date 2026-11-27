import { useSyncExternalStore } from 'react';
import { isSoundOn, setSound, subscribeSound } from '../lib/sound-store';

interface Props {
  /** Accessible name, constant ("Sound"). State is exposed via aria-pressed. */
  label: string;
  onText: string;
  offText: string;
}

const BARS = [0, 1, 2, 3, 4];

export default function SoundToggle({ label, onText, offText }: Props) {
  const on = useSyncExternalStore(subscribeSound, isSoundOn, () => false);

  return (
    <button
      type="button"
      className="sound-toggle"
      aria-pressed={on}
      onClick={() => void setSound(!on)}
    >
      <svg className="sound-toggle__icon" viewBox="0 0 20 16" width="20" height="16" aria-hidden="true" focusable="false">
        {BARS.map((i) => (
          <rect key={i} className="sound-toggle__bar" x={1 + i * 4} y="2" width="2" height="12" rx="1" style={{ animationDelay: `${i * -0.17}s` }} />
        ))}
      </svg>
      <span className="sound-toggle__text">
        {label}
        <span className="sound-toggle__state" aria-hidden="true"> {on ? onText : offText}</span>
      </span>
    </button>
  );
}
