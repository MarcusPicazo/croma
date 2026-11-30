/**
 * Physics of act III — run with `npm test` (Node's built-in test runner with
 * native TypeScript type stripping, Node ≥ 22.18).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SPEED_OF_LIGHT,
  VISIBLE_MAX_HZ,
  VISIBLE_MIN_HZ,
  agreement,
  cie1931,
  frequencyFromNm,
  hexToOklab,
  hueDistance,
  linearToOklab,
  linearToSrgb,
  midiFrequency,
  noteToLight,
  octavesToLight,
  oklabToLinear,
  spectralChromaticity,
  spectralColor,
  srgbToLinear,
  wavelengthNm,
  xyzToLinearSrgb,
} from '../src/physics/light.ts';

const near = (a: number, b: number, eps: number, msg?: string) =>
  assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} expected ${b} ± ${eps}, got ${a}`);

test('equal temperament: A4 = 440 Hz, C4 ≈ 261.626 Hz, octave doubles', () => {
  near(midiFrequency(69), 440, 1e-12);
  near(midiFrequency(60), 261.6255653, 1e-6);
  near(midiFrequency(81) / midiFrequency(69), 2, 1e-12);
});

test('A4 raised 40 octaves: 440 × 2⁴⁰ Hz = 483.785 THz, λ ≈ 619.68 nm (orange)', () => {
  const r = octavesToLight(440);
  assert.equal(r.n, 40);
  near(r.frequency, 440 * 2 ** 40, 1);
  near(r.frequency / 1e12, 483.785116, 1e-5);
  near(r.wavelength, 619.681, 1e-3);
  assert.equal(r.visible, true);
});

test('λ = c / f round-trips', () => {
  for (const nm of [380, 450, 555, 620, 750]) near(wavelengthNm(frequencyFromNm(nm)), nm, 1e-9);
  near(wavelengthNm(SPEED_OF_LIGHT / 500e-9), 500, 1e-9);
});

test('every pitch class lands in the visible band after 40 or 41 octaves', () => {
  for (let midi = 60; midi < 72; midi++) {
    const r = octavesToLight(midiFrequency(midi));
    assert.ok(r.n === 40 || r.n === 41, `MIDI ${midi}: n = ${r.n}`);
    assert.ok(r.frequency >= VISIBLE_MIN_HZ && r.frequency <= VISIBLE_MAX_HZ, `MIDI ${midi}: ${r.frequency}`);
    // One octave lower is below the band: n is the smallest.
    assert.ok(r.frequency / 2 < VISIBLE_MIN_HZ);
  }
});

test('the visible band is narrower than an octave (so each note lands at most once)', () => {
  assert.ok(VISIBLE_MAX_HZ / VISIBLE_MIN_HZ < 2);
});

test('octavesToLight is octave-invariant (C2, C4 and C6 give the same light)', () => {
  const a = octavesToLight(midiFrequency(36));
  const b = octavesToLight(midiFrequency(60));
  const c = octavesToLight(midiFrequency(84));
  near(a.frequency, b.frequency, 1e-3);
  near(b.frequency, c.frequency, 1e-3);
  assert.equal(a.n - b.n, 2);
  assert.equal(b.n - c.n, 2);
});

test('the octave above F♯4 wraps: F♯ is deep red, F is violet', () => {
  const fs = noteToLight(66);
  const f = noteToLight(65);
  assert.ok(fs.wavelength > 700, `F♯ ${fs.wavelength}`);
  assert.ok(f.wavelength < 400, `F ${f.wavelength}`);
});

test('CIE 1931: ȳ peaks ≈ 1 near 555 nm; x̄ second lobe near 442 nm; z̄ ≈ 0 in the red', () => {
  near(cie1931(555)[1], 1, 0.01);
  assert.ok(cie1931(555)[1] > cie1931(500)[1] && cie1931(555)[1] > cie1931(610)[1]);
  assert.ok(cie1931(442)[0] > cie1931(480)[0]);
  near(cie1931(650)[2], 0, 0.001);
});

test('XYZ → sRGB: the D65 white point maps to (1, 1, 1)', () => {
  const [r, g, b] = xyzToLinearSrgb(0.95047, 1, 1.08883);
  near(r, 1, 2e-3);
  near(g, 1, 2e-3);
  near(b, 1, 2e-3);
});

test('sRGB transfer functions are inverse', () => {
  for (const v of [0, 0.002, 0.04, 0.2, 0.5, 0.9, 1]) near(srgbToLinear(linearToSrgb(v)), v, 1e-9);
});

test('spectral colors have the expected dominant channels', () => {
  const blue = spectralColor(450).linear;
  assert.ok(blue[2] === 1 && blue[0] < blue[2] && blue[1] < blue[2], `450 nm ${blue}`);
  const green = spectralColor(530).linear;
  assert.ok(green[1] === 1 && green[0] < 1 && green[2] < 1, `530 nm ${green}`);
  // 580 nm reads yellow once encoded for display (linear green ≈ 0.5 → sRGB ≈ 0.73).
  const yellow = spectralColor(580).linear.map(linearToSrgb);
  assert.ok(yellow[0]! > 0.9 && yellow[1]! > 0.65 && yellow[2]! < 0.3, `580 nm ${yellow}`);
  const red = spectralColor(650).linear;
  assert.ok(red[0] === 1 && red[1] < 0.3 && red[2] < 0.3, `650 nm ${red}`);
  const deepRed = spectralColor(737).linear;
  assert.ok(deepRed[0] === 1 && deepRed[1] < 0.3 && deepRed[2] < 0.3, `737 nm ${deepRed}`);
  const violet = spectralColor(400).linear;
  assert.ok(violet[2] === 1 && violet[0] > violet[1], `400 nm ${violet}`);
});

test('the CMF fit agrees with the tabulated spectral locus in the middle of the spectrum', () => {
  for (let nm = 480; nm <= 640; nm += 10) {
    const [X, Y, Z] = cie1931(nm);
    const [x, y] = spectralChromaticity(nm);
    near(X / (X + Y + Z), x, 0.02, `x @ ${nm} nm`);
    near(Y / (X + Y + Z), y, 0.02, `y @ ${nm} nm`);
  }
});

test('the red end of the locus is flat beyond 700 nm', () => {
  assert.deepEqual(spectralChromaticity(700), spectralChromaticity(760));
});

test('displayed spectral color keeps the perceived hue of the light', () => {
  for (const nm of [400, 450, 500, 550, 600, 650, 700]) {
    const c = spectralColor(nm);
    const shown = (Math.atan2(hexToOklab(c.hex)[2], hexToOklab(c.hex)[1]) * 180) / Math.PI;
    assert.ok(hueDistance((shown + 360) % 360, c.hue) < 2.5, `${nm} nm: ${shown} vs ${c.hue}`);
  }
});

test('OKLab round-trips through linear sRGB', () => {
  for (const c of [[1, 0, 0], [0.2, 0.5, 0.9], [0, 0, 0.01]]) {
    const [L, a, b] = linearToOklab(c);
    const back = oklabToLinear(L, a, b);
    for (let i = 0; i < 3; i++) near(back[i]!, c[i]!, 1e-6);
  }
});

test('spectral colors are gamut-mapped: every channel in [0, 1], at least one channel = 1', () => {
  for (let nm = 380; nm <= 760; nm += 5) {
    const { linear } = spectralColor(nm);
    for (const c of linear) assert.ok(c >= 0 && c <= 1, `${nm} nm: ${linear}`);
    near(Math.max(...linear), 1, 1e-12);
  }
});

test('OKLab: white L = 1, black L = 0, grey is neutral', () => {
  near(hexToOklab('#ffffff')[0], 1, 1e-3);
  near(hexToOklab('#000000')[0], 0, 1e-9);
  const [, a, b] = hexToOklab('#777777');
  near(a, 0, 1e-3);
  near(b, 0, 1e-3);
});

test('hue distance wraps around 360°', () => {
  assert.equal(hueDistance(350, 10), 20);
  assert.equal(hueDistance(10, 190), 180);
  assert.equal(hueDistance(0, 0), 0);
});

test('agreement: identical colors match, complementary colors differ', () => {
  assert.equal(agreement('#ff8800', '#ff8800').verdict, 'match');
  assert.equal(agreement('#ff8800', '#ff8800').deltaE, 0);
  assert.equal(agreement('#ff0000', '#00ffff').verdict, 'different');
});
