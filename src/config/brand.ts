/**
 * Brand configuration — the single source of truth for every piece of brand
 * text, color and link. To rename the project, change it here only.
 *
 * Keep this file free of imports and TS-only runtime syntax (enums, namespaces):
 * it is also loaded directly by Node in `scripts/generate-icons.mjs`.
 */

export const BRAND = {
  /** Product name (provisional). */
  name: 'Croma',
  /** Short name for the installed PWA (home-screen label). */
  shortName: 'Croma',

  author: {
    name: 'Marcus Escalona',
    role: {
      en: 'Physicist, musician, audio engineer and developer',
      es: 'Físico, músico, ingeniero de audio y desarrollador',
    },
  },

  tagline: {
    en: 'Hear in color.',
    es: 'Escucha el color.',
  },

  description: {
    en: 'Hear in color — an interactive chromesthesia experience by Marcus Escalona, a synesthete who sees sound as color.',
    es: 'Escucha el color — una experiencia interactiva de cromestesia de Marcus Escalona, un sinestésico que ve el sonido como color.',
  },

  colors: {
    background: '#000000',
    foreground: '#f5f5f7',
    muted: '#8e8e93',
    subtle: '#7c7c82',
    hairline: 'rgba(255, 255, 255, 0.12)',
    /** PWA theme color (browser UI / status bar). */
    theme: '#000000',
  },

  links: {
    linkedin: 'https://www.linkedin.com/in/marcus-escalona/',
    portfolio: 'https://marcusescalona.art',
  },

  /** Production origin, used for canonical URLs and Open Graph. */
  siteUrl: 'https://cromamarcus.netlify.app',
} as const;

export type Brand = typeof BRAND;
