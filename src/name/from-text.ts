/**
 * For visitors who type their name instead of saying it: a deterministic
 * "voice" built from the letters. The plan (syllables, vowels, pitches,
 * durations) is a pure function of the name; it is then sung by a small
 * formant synth offline, and that audio goes through exactly the same
 * analysis as a real voice. Same name → same sound → same portrait.
 */

export interface SyllablePlan {
  /** Onset consonants (lowercase ASCII). */
  onset: string;
  /** Nucleus vowel: a e i o u. */
  vowel: 'a' | 'e' | 'i' | 'o' | 'u';
  /** MIDI pitch. */
  midi: number;
  /** Start (s) and duration (s). */
  at: number;
  dur: number;
  /** Fricative onset (s, f, z, j, x, h, c, v, sh…) → noise burst. */
  fricative: boolean;
}

export interface NamePhrase {
  text: string;
  syllables: SyllablePlan[];
  duration: number;
}

const VOWELS = 'aeiouy';
const FRICATIVES = new Set(['s', 'f', 'z', 'j', 'x', 'h', 'c', 'v', 'sh', 'ch']);
/** A minor pentatonic, relative to A: A C D E G (the piece's key). */
const PENTA = [0, 3, 5, 7, 10];

/** Letters only, no diacritics, lowercase. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/** Plans the sung name (pure, deterministic). */
export function nameToPhrase(name: string): NamePhrase {
  const text = name.trim().slice(0, 32);
  const s = normalizeName(text) || 'a';
  // Split into syllables: (consonants)* vowel-group (trailing consonants go to the last syllable).
  const parts: { onset: string; vowel: string; coda: string }[] = [];
  let i = 0;
  while (i < s.length) {
    let onset = '';
    while (i < s.length && !VOWELS.includes(s[i]!)) onset += s[i++];
    let vowel = '';
    while (i < s.length && VOWELS.includes(s[i]!)) vowel += s[i++];
    if (!vowel) {
      if (parts.length) parts[parts.length - 1]!.coda += onset;
      else parts.push({ onset: '', vowel: 'a', coda: onset });
      break;
    }
    parts.push({ onset, vowel, coda: '' });
  }
  const code = (str: string) => [...str].reduce((a, c) => a + c.charCodeAt(0) - 96, 0);
  const base = 52 + (code(s) % 3) * 2; // E3, F♯3 or G♯3 centre, by the whole name
  let at = 0.05;
  const syllables: SyllablePlan[] = parts.slice(0, 8).map((p, k, all) => {
    const v = (p.vowel.replace('y', 'i')[0] ?? 'a') as SyllablePlan['vowel'];
    const degree = PENTA[(code(p.onset + p.vowel) + k) % PENTA.length]!;
    const last = k === all.length - 1;
    // Names tend to rise on the stressed syllable and fall at the end.
    const midi = base + degree - (last && all.length > 1 ? 3 : 0);
    const dur = 0.17 + 0.025 * (p.onset.length + p.vowel.length + p.coda.length) + (last ? 0.12 : 0);
    const first = p.onset.slice(0, 2);
    const plan: SyllablePlan = {
      onset: p.onset,
      vowel: v,
      midi: Math.max(45, Math.min(69, midi)),
      at,
      dur,
      fricative: FRICATIVES.has(first) || FRICATIVES.has(first[0] ?? ''),
    };
    at += dur + 0.04;
    return plan;
  });
  return { text, syllables, duration: at + 0.15 };
}

/** Formants (Hz) of the five vowels (average adult voice). */
const FORMANTS: Record<SyllablePlan['vowel'], [number, number, number]> = {
  a: [800, 1200, 2600],
  e: [500, 1900, 2600],
  i: [320, 2300, 3000],
  o: [500, 900, 2500],
  u: [330, 800, 2400],
};

/** Sings the plan offline (22.05 kHz mono). Deterministic: no randomness but a seeded noise table. */
export async function synthesizeName(phrase: NamePhrase): Promise<AudioBuffer> {
  const rate = 22050;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * (phrase.duration + 0.3)), rate);
  const src = new OscillatorNode(ctx, { type: 'sawtooth' });
  const src2 = new OscillatorNode(ctx, { type: 'sawtooth', detune: 7 });
  const vib = new OscillatorNode(ctx, { frequency: 5.2 });
  const vibDepth = new GainNode(ctx, { gain: 1.8 });
  vib.connect(vibDepth);
  vibDepth.connect(src.frequency);
  vibDepth.connect(src2.frequency);
  const voice = new GainNode(ctx, { gain: 0 });
  const mix = new GainNode(ctx, { gain: 1 });
  src.connect(mix);
  src2.connect(mix);
  const bands = [0, 1, 2].map((k) => {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', Q: [7, 9, 10][k]! });
    const g = new GainNode(ctx, { gain: [2.4, 1.4, 0.45][k]! });
    mix.connect(bp).connect(g).connect(voice);
    return bp;
  });
  voice.connect(ctx.destination);

  // Seeded noise for fricatives.
  const noise = ctx.createBuffer(1, rate, rate);
  const nd = noise.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < nd.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    nd[i] = (seed / 0x7fffffff) * 2 - 1;
  }
  const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  const first = phrase.syllables[0];
  if (first) {
    src.frequency.setValueAtTime(mtof(first.midi), 0);
    src2.frequency.setValueAtTime(mtof(first.midi), 0);
  }
  for (const syl of phrase.syllables) {
    const f = mtof(syl.midi);
    const vowelAt = syl.at + (syl.fricative ? 0.07 : 0.02);
    for (const o of [src, src2]) o.frequency.setTargetAtTime(f, syl.at, 0.03);
    FORMANTS[syl.vowel].forEach((hz, k) => bands[k]!.frequency.setTargetAtTime(hz, syl.at, 0.025));
    voice.gain.setTargetAtTime(syl.onset ? 0.05 : 0.2, syl.at, 0.01);
    voice.gain.setTargetAtTime(0.34, vowelAt, 0.03);
    voice.gain.setTargetAtTime(0.02, syl.at + syl.dur - 0.05, 0.03);
    if (syl.fricative) {
      const n = new AudioBufferSourceNode(ctx, { buffer: noise });
      const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 3800 });
      const g = new GainNode(ctx, { gain: 0 });
      g.gain.setValueAtTime(0, syl.at);
      g.gain.linearRampToValueAtTime(0.12, syl.at + 0.02);
      g.gain.linearRampToValueAtTime(0, syl.at + 0.08);
      n.connect(hp).connect(g).connect(ctx.destination);
      n.start(syl.at, (syl.at * 3.7) % 0.8);
      n.stop(syl.at + 0.1);
    }
  }
  const end = phrase.duration + 0.25;
  for (const o of [src, src2, vib]) {
    o.start(0);
    o.stop(end);
  }
  return ctx.startRendering();
}
