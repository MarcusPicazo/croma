/**
 * "Say your name" — local voice analysis and the typed-name plan (npm test).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyseVoice, centroidOf, fft, hashInts } from '../src/name/analyse.ts';
import { nameToPhrase, normalizeName } from '../src/name/from-text.ts';

const RATE = 22050;

/** A "voice": harmonic tone with a pitch glide and syllable-shaped bursts. */
function voice(opts: { f0: number; f1?: number; bursts: number; dur: number; gap?: number }): Float32Array {
  const n = Math.round(RATE * (opts.dur + 0.4));
  const out = new Float32Array(n);
  const burst = opts.dur / opts.bursts;
  const gap = opts.gap ?? 0.07;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE - 0.2;
    if (t < 0 || t > opts.dur) continue;
    const u = t / opts.dur;
    const f = opts.f0 + ((opts.f1 ?? opts.f0) - opts.f0) * u;
    phase += (2 * Math.PI * f) / RATE;
    const local = t % burst;
    const env = local < burst - gap ? Math.sin((Math.PI * local) / (burst - gap)) : 0;
    out[i] = 0.3 * env * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase));
  }
  return out;
}

test('FFT of a pure tone peaks at its bin', () => {
  const n = 1024;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * 32 * i) / n);
  fft(re, im);
  let best = 0;
  for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k]!, im[k]!) > Math.hypot(re[best]!, im[best]!)) best = k;
  assert.equal(best, 32);
});

test('spectral centroid of a 1 kHz sine ≈ 1 kHz', () => {
  const frame = new Float32Array(2048).map((_, i) => Math.sin((2 * Math.PI * 1000 * i) / RATE));
  const c = centroidOf(frame, RATE);
  assert.ok(Math.abs(c - 1000) < 60, `centroid ${c}`);
});

test('a steady 220 Hz voice: dominant A3, level contour, one syllable', async () => {
  const sig = (await analyseVoice(voice({ f0: 220, bursts: 1, dur: 0.8, gap: 0 }), RATE))!;
  assert.ok(sig);
  assert.equal(sig.dominant, 57);
  assert.equal(sig.direction, 'level');
  assert.equal(sig.syllables, 1);
  assert.ok(Math.abs(sig.duration - 0.8) < 0.15, `duration ${sig.duration}`);
});

test('three bursts are three syllables', async () => {
  const sig = (await analyseVoice(voice({ f0: 196, bursts: 3, dur: 1.2, gap: 0.12 }), RATE))!;
  assert.equal(sig.syllables, 3);
});

test('a rising glide is "rising", a falling one "falling"', async () => {
  const up = (await analyseVoice(voice({ f0: 150, f1: 300, bursts: 1, dur: 1, gap: 0 }), RATE))!;
  const down = (await analyseVoice(voice({ f0: 300, f1: 150, bursts: 1, dur: 1, gap: 0 }), RATE))!;
  assert.equal(up.direction, 'rising');
  assert.equal(down.direction, 'falling');
  assert.ok(up.high - up.low > 9, `range ${up.low}–${up.high}`);
});

test('same voice → same signature and seed; different voice → different seed', async () => {
  const a = (await analyseVoice(voice({ f0: 220, bursts: 2, dur: 0.9 }), RATE))!;
  const b = (await analyseVoice(voice({ f0: 220, bursts: 2, dur: 0.9 }), RATE))!;
  const c = (await analyseVoice(voice({ f0: 330, bursts: 3, dur: 1.1 }), RATE))!;
  assert.deepEqual(a, b);
  assert.notEqual(a.seed, c.seed);
});

test('silence is not a voice', async () => {
  assert.equal(await analyseVoice(new Float32Array(RATE), RATE), null);
});

test('hashInts is stable and order-sensitive', () => {
  assert.equal(hashInts([1, 2, 3]), hashInts([1, 2, 3]));
  assert.notEqual(hashInts([1, 2, 3]), hashInts([3, 2, 1]));
});

test('names are normalized (accents, case, symbols)', () => {
  assert.equal(normalizeName('Lucía-María Ñ'), 'luciamarian');
});

test('typed names: syllables follow vowel groups, plan is deterministic', () => {
  const p = nameToPhrase('Valentina');
  assert.equal(p.syllables.length, 4);
  assert.deepEqual(p.syllables.map((s) => s.vowel), ['a', 'e', 'i', 'a']);
  assert.deepEqual(nameToPhrase('Valentina'), p);
  assert.notDeepEqual(nameToPhrase('Marcus').syllables, p.syllables);
  assert.ok(p.syllables.every((s) => s.midi >= 45 && s.midi <= 69));
  assert.ok(p.duration > 0.8 && p.duration < 2.5, `duration ${p.duration}`);
});

test('a name with no vowels still sings', () => {
  const p = nameToPhrase('Brr');
  assert.equal(p.syllables.length, 1);
});
