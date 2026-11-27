/**
 * HERO_TUNING — every knob of the hero effect, in one place.
 *
 * Units are chosen to be intuitive: distances in CSS pixels, times in seconds.
 * The engine reads these through `engine.setTuning(partial)`, so you can also
 * tweak them live from the console in dev:  window.__croma.setTuning({ exposure: 2 })
 */
export interface HeroTuning {
  /** Ring expansion speed (CSS px / second). Higher = faster, more energetic ripples. */
  waveSpeed: number;
  /** Lifetime of each drop (seconds). Higher = longer trails, denser screen. */
  dropLife: number;
  /** Ring thickness (CSS px, gaussian width). Higher = softer, glowier rings. */
  ringThickness: number;
  /** Concentric rings per drop (1–4). More = more "watery", busier. */
  ringCount: number;
  /** Distance between concentric rings (CSS px). */
  ringSpacing: number;
  /** Tone-mapping exposure. Higher = brighter light, more saturated crossings. */
  exposure: number;
  /** Cursor distance between drops (CSS px). Lower = denser trail. */
  dropSpacing: number;
  /** Hard cap on drops emitted per second by the cursor. */
  maxDropsPerSecond: number;
  /** Chromatic dispersion: R/B radius offset (CSS px). Higher = more prismatic edges. */
  dispersion: number;
  /** Cursor smoothing per 60 fps frame (0–1). Lower = lazier, more elegant brush. */
  cursorLerp: number;
  /** Film grain amount (0–0.1). Keep very low; it only shows on lit areas. */
  grain: number;
  /** Strength of the soft glow at the core of each drop. */
  coreGlow: number;
  /** Wave interference: crest + crest brighten, crest + trough cancel (0–1). */
  interference: number;
  /** Seconds without interaction before the hero starts "breathing". */
  idleDelay: number;
  /** Average seconds between idle drops. */
  idleInterval: number;
  /** Amplitude of idle drops (0–1). */
  idleIntensity: number;
  /** Device pixel ratio cap (perf vs. sharpness). */
  dprCap: number;
}

export const HERO_TUNING: HeroTuning = {
  waveSpeed: 190,
  dropLife: 2.5,
  ringThickness: 2.6,
  ringCount: 3,
  ringSpacing: 20,
  exposure: 1.45,
  dropSpacing: 28,
  maxDropsPerSecond: 20,
  dispersion: 1.8,
  cursorLerp: 0.12,
  grain: 0.035,
  coreGlow: 0.55,
  interference: 0.35,
  idleDelay: 4,
  idleInterval: 1.6,
  idleIntensity: 0.38,
  dprCap: 1.75,
};
