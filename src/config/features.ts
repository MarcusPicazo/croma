/**
 * Feature flags for routes that don't exist yet.
 * Flip to `true` when the route ships: teasers turn their "Coming soon" pill
 * into a real link to it (EN "/experience/", ES "/es/experience/", etc.).
 */
export const FEATURES = {
  experience: false,
  spaces: false,
} as const;

export type Feature = keyof typeof FEATURES;
