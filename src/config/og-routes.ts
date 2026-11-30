/**
 * Text drawn into the per-route Open Graph images (1200×630), generated at
 * build time by scripts/generate-icons.mjs (Node, no Astro pipeline — so this
 * file has no imports). Page titles/descriptions themselves live in i18n.
 * Output: /icons/og-<route>-<lang>.png
 */
export const OG_ROUTES = {
  experience: { en: 'See your sound', es: 'Mira tu sonido' },
  spaces: { en: 'Synesthetic Spaces', es: 'Espacios sinestésicos' },
  'about-project': { en: 'About the project', es: 'Sobre el proyecto' },
  press: { en: 'Press kit', es: 'Kit de prensa' },
} as const;

export type OgRoute = keyof typeof OG_ROUTES;

export const ogImagePath = (route: OgRoute | 'home', lang: 'en' | 'es') =>
  route === 'home' ? (lang === 'es' ? '/icons/og-es.png' : '/icons/og.png') : `/icons/og-${route}-${lang}.png`;

/** Scenes get their own OG image composed from the poster: /icons/og-space-<slug>-<lang>.png */
export const ogScenePath = (slug: string, lang: 'en' | 'es') => `/icons/og-space-${slug}-${lang}.png`;
