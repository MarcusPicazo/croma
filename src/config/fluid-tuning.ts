/**
 * FLUID_TUNING — every knob of the "liquid light" world (home page).
 *
 * The world is a 2D stable-fluids simulation (Stam): velocity is advected,
 * made divergence-free with a Jacobi pressure solve, and given back its small
 * eddies with vorticity confinement. Color ("ink of light") rides on the flow
 * and fades slowly. Distances are CSS pixels, times seconds.
 *
 * Live tweaking in dev:  window.__croma.world.setTuning({ exposure: 1.4 })
 */
export interface FluidTuning {
  /** Simulation grid = canvas size × this (desktop). 0.25 ⇒ 1/4 resolution. */
  simScale: number;
  /** Same on phones / coarse pointers (1/8 by default). */
  simScaleMobile: number;
  /** Dye (color) grid relative to the simulation grid (2 ⇒ dye twice as sharp). */
  dyeScale: number;
  /** Jacobi iterations of the pressure solve. */
  pressureIterations: number;
  /** Pressure carried over between frames (0–1); higher = faster convergence. */
  pressureDecay: number;
  /** How fast velocity calms down (1/s). */
  velocityDissipation: number;
  /** How fast color fades (1/s). Low = light lingers like ink. */
  dyeDissipation: number;
  /** Vorticity confinement: re-injects the small swirls numerical damping kills. */
  curl: number;
  /** Cursor push: velocity splat gain (velocity in px/s → flow). */
  pointerForce: number;
  /** Radius of the cursor's push (CSS px). */
  pointerRadius: number;
  /** Ink brightness multiplier for every injection. */
  inkGain: number;
  /** Tone-mapping exposure. */
  exposure: number;
  /** Global saturation (1 = untouched, < 1 = cinematic, color as something precious). */
  saturation: number;
  /** Bloom: brightness threshold (linear). */
  bloomThreshold: number;
  /** Bloom: strength added back. */
  bloomIntensity: number;
  /** Film grain (0–0.1). Scaled by luminance so pure black stays #000. */
  grain: number;
  /** Vignette strength (0–1). */
  vignette: number;
  /** Ring accents (keys): expansion speed px/s. */
  ringSpeed: number;
  /** Ring accents: gaussian half-width px (thick, few, alive — no moiré). */
  ringWidth: number;
  /** Ring accents: lifetime s. */
  ringLife: number;
  /** Device-pixel-ratio cap for the final composite. */
  dprCap: number;
  /** Below this fps (sustained) quality steps down. */
  lowFps: number;
  /** Cursor smoothing per 60 fps frame (0–1). */
  cursorLerp: number;
  /** Cursor travel (CSS px) between played notes. */
  noteSpacing: number;
}

export const FLUID_TUNING: FluidTuning = {
  simScale: 0.25,
  simScaleMobile: 0.125,
  dyeScale: 2,
  pressureIterations: 20,
  pressureDecay: 0.8,
  velocityDissipation: 0.9,
  dyeDissipation: 0.7,
  curl: 18,
  pointerForce: 1.1,
  pointerRadius: 90,
  inkGain: 1,
  exposure: 0.95,
  saturation: 0.7,
  bloomThreshold: 0.5,
  bloomIntensity: 0.32,
  grain: 0.03,
  vignette: 0.35,
  ringSpeed: 150,
  ringWidth: 5,
  ringLife: 2.2,
  dprCap: 1.5,
  lowFps: 45,
  cursorLerp: 0.16,
  noteSpacing: 140,
};
