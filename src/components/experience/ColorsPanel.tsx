import { useEffect, useId, useState } from 'react';
import { NOTE_NAMES } from '../../config/synesthesia-map';
import { downloadBlob } from '../../experience/download';
import { BLANK_MAP, MARCUS_MAP, exportMapJson, loadMap, renderFingerprint, saveMap } from '../../experience/my-map';
import { fill, useExperience } from './context';

/**
 * "My colors": the visitor builds their own note → color map, compares it
 * side by side with Marcus's, saves it locally, exports JSON and renders a
 * shareable "synesthetic fingerprint" PNG.
 */
export default function ColorsPanel() {
  const { dict, stage, noteNames } = useExperience();
  const t = dict.colors;
  const nameId = useId();
  const [colors, setColors] = useState<string[]>(() => [...BLANK_MAP]);
  const [name, setName] = useState('');
  const [useOnStage, setUseOnStage] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const stored = loadMap();
    if (stored) {
      setColors(stored.colors);
      setName(stored.name);
    }
    setLoaded(true);
    return () => stage.current?.setPalette(null); // leaving the tab restores Marcus's map
  }, [stage]);

  useEffect(() => {
    if (!loaded) return;
    setSaved(saveMap({ colors, name }));
  }, [colors, name, loaded]);

  useEffect(() => {
    stage.current?.setPalette(useOnStage ? colors : null);
  }, [useOnStage, colors, stage]);

  const setColor = (i: number, hex: string) => {
    setColors((prev) => prev.map((c, k) => (k === i ? hex.toLowerCase() : c)));
    // Preview: a ripple of this note, in the color now on stage.
    stage.current?.emit({ x: 0.15 + (0.7 * i) / 11, y: 0.4, note: NOTE_NAMES[i]!, octave: 4, velocity: 0.4 });
  };

  const fingerprint = async () => {
    const blob = await renderFingerprint(
      { colors, name },
      { title: t.fingerprintTitle, noteNames, footer: t.fingerprintFooter },
    );
    if (blob) downloadBlob(blob, `croma-fingerprint${name ? `-${name.trim().toLowerCase().replace(/\s+/g, '-')}` : ''}.png`);
  };

  return (
    <div className="xp-colors">
      <div className="xp-intro xp-intro--compact">
        <h2 className="xp-intro__title">{t.title}</h2>
        <p className="xp-intro__body">{t.body}</p>
      </div>

      <div className="xp-map" role="table" aria-label={t.title}>
        <div className="xp-map__head" role="row">
          <span role="columnheader">
            <span className="visually-hidden">#</span>
          </span>
          <span role="columnheader">{t.marcus}</span>
          <span role="columnheader">{t.yours}</span>
        </div>
        {NOTE_NAMES.map((n, i) => (
          <div key={n} className="xp-map__row" role="row">
            <span role="rowheader" className="xp-map__note">
              {noteNames[i]}
            </span>
            <span role="cell" className="xp-swatch" style={{ ['--c' as string]: MARCUS_MAP[i] }}>
              <span className="xp-swatch__chip" aria-hidden="true" />
              <span className="xp-swatch__hex">{MARCUS_MAP[i]!.toUpperCase()}</span>
            </span>
            <span role="cell" className="xp-swatch xp-swatch--input" style={{ ['--c' as string]: colors[i] }}>
              <input
                type="color"
                value={colors[i]}
                aria-label={fill(t.noteColor, { note: noteNames[i] ?? n })}
                onChange={(e) => setColor(i, e.target.value)}
              />
              <span className="xp-swatch__hex">{colors[i]!.toUpperCase()}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="xp-colors__actions">
        <button type="button" className="xp-btn" aria-pressed={useOnStage} onClick={() => setUseOnStage((v) => !v)}>
          <span className="xp-switch" aria-hidden="true" />
          {t.useOnStage}
        </button>
        <button type="button" className="xp-btn xp-btn--ghost" onClick={() => setColors([...MARCUS_MAP])}>
          {t.resetMarcus}
        </button>
        <button type="button" className="xp-btn xp-btn--ghost" onClick={() => setColors([...BLANK_MAP])}>
          {t.resetBlank}
        </button>
      </div>

      <div className="xp-colors__share">
        <label htmlFor={nameId} className="xp-label">
          {t.name}
        </label>
        <input
          id={nameId}
          className="xp-input"
          type="text"
          maxLength={28}
          autoComplete="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="xp-colors__actions">
          <button type="button" className="cta" onClick={() => void fingerprint()}>
            {t.fingerprint}
          </button>
          <button type="button" className="xp-btn" onClick={() => downloadBlob(exportMapJson({ colors, name }), 'croma-my-map.json')}>
            {t.export}
          </button>
        </div>
        {saved !== null && <p className="xp-note">{saved ? t.saved : t.notSaved}</p>}
      </div>
    </div>
  );
}
