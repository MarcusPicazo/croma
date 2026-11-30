import { useSyncExternalStore } from 'react';
import { getVolume, setVolume, subscribeVolume } from '../lib/sound-store';
import SoundToggle from './SoundToggle';

interface Props {
  label: string;
  onText: string;
  offText: string;
  volumeLabel: string;
}

/** Mute toggle + global volume, always visible in the header. */
export default function SoundControls({ label, onText, offText, volumeLabel }: Props) {
  const volume = useSyncExternalStore(subscribeVolume, getVolume, () => 0.8);
  return (
    <div className="sound-controls">
      <SoundToggle label={label} onText={onText} offText={offText} />
      <input
        className="volume"
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(volume * 100)}
        aria-label={volumeLabel}
        aria-valuetext={`${Math.round(volume * 100)}%`}
        onChange={(e) => setVolume(Number(e.currentTarget.value) / 100)}
      />
    </div>
  );
}
